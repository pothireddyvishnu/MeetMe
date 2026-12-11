import { randomUUID } from "node:crypto";
import { Server } from "socket.io";
import { Meeting } from "../models/meeting.model.js";
import { Room } from "../models/room.model.js";
import { acceptsOrigin, createRateLimiter } from "../security/request.js";
import { buildIceServers, findRoom, ownsRoom, roomCodeIsValid } from "./rooms.js";

const maxParticipants = 8;
const maxPending = 12;
const maxChatHistory = 100;
const reconnectWindow = 120_000;
const visitPattern = /^[a-f0-9]{48}$/;
const ackError = (ack, message) => ack({ error: message });

function safeName(name) {
    return typeof name === "string"
        ? name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, "").trim().slice(0, 80)
        : "";
}

function safeSignal(signal) {
    if (!signal || typeof signal !== "object" || Array.isArray(signal)) return null;
    const { sdp, ice, sharingScreen, cameraOn } = signal;
    if (sdp) {
        if (!["offer", "answer"].includes(sdp.type) || typeof sdp.sdp !== "string" || sdp.sdp.length > 48_000) return null;
        return { sdp: { type: sdp.type, sdp: sdp.sdp }, sharingScreen: sharingScreen === true, cameraOn: cameraOn === true };
    }
    if (ice) {
        if (typeof ice.candidate !== "string" || ice.candidate.length > 2048
            || (ice.sdpMid != null && (typeof ice.sdpMid !== "string" || ice.sdpMid.length > 64))
            || (ice.sdpMLineIndex != null && (!Number.isInteger(ice.sdpMLineIndex) || ice.sdpMLineIndex < 0 || ice.sdpMLineIndex > 8))
            || (ice.usernameFragment != null && (typeof ice.usernameFragment !== "string" || ice.usernameFragment.length > 256))) return null;
        return { ice: { candidate: ice.candidate, sdpMid: ice.sdpMid, sdpMLineIndex: ice.sdpMLineIndex, usernameFragment: ice.usernameFragment } };
    }
    if (typeof sharingScreen === "boolean" && typeof cameraOn === "boolean") return { sharingScreen, cameraOn };
    return null;
}

export function connectToSocket(server, { cookies, address, publicOrigin, turnUrls, turnSecret }) {
    const openSocket = createRateLimiter(120, 60_000);
    const tryJoin = createRateLimiter(60, 60_000);
    const sendSignal = createRateLimiter(360, 60_000);
    const postChat = createRateLimiter(20, 10_000);
    const io = new Server(server, {
        maxHttpBufferSize: 64 * 1024,
        allowRequest: (request, done) => {
            const allowed = acceptsOrigin(request, publicOrigin) && openSocket(address(request));
            done(allowed ? null : "Connection refused", allowed);
        },
    });
    const rooms = new Map();

    function stateFor(code) {
        if (!rooms.has(code)) {
            rooms.set(code, { name: "meeting:" + code, active: new Map(), visits: new Map(), pending: new Map(), messages: [], sequence: 0, admitting: 0 });
        }
        const state = rooms.get(code);
        clearTimeout(state.cleanup);
        return state;
    }

    function scheduleCleanup(code, state) {
        if (state.active.size || state.pending.size || state.admitting) return;
        clearTimeout(state.cleanup);
        state.cleanup = setTimeout(() => {
            if (!state.active.size && !state.pending.size && rooms.get(code) === state) rooms.delete(code);
        }, reconnectWindow);
        state.cleanup.unref();
    }

    function sendWaitingList(state) {
        const queue = [...state.pending.values()].map(({ participant }) => ({
            id: participant.id, displayName: participant.displayName,
        }));
        for (const member of state.active.values()) {
            if (member.host) member.socket.emit("waiting-list", queue);
        }
    }

    function fullName(state, base) {
        const names = new Set([...state.active.values(), ...state.pending.values()].map(({ participant }) => participant.displayName));
        let displayName = base;
        for (let count = 2; names.has(displayName); count += 1) displayName = `${base} (${count})`;
        return displayName;
    }

    async function admit(entry, recordHostName = false) {
        const { socket, state, code, user, visitId, participant, host, hostName } = entry;
        if (!socket.connected) return "You disconnected. Try rejoining the room.";
        if (state.active.size + state.admitting >= maxParticipants) {
            return "This room is full. Try again when a participant leaves.";
        }

        state.admitting += 1;
        try {
            if (recordHostName) {
                await Room.updateOne({ code }, { $set: { hostName } });
            }
            if (user) {
                await Meeting.updateOne({ userId: user._id, visitId },
                    { $setOnInsert: { meetingCode: code, joinedAt: new Date(), hostName } }, { upsert: true }).catch((error) => {
                    if (error.code !== 11000) throw error;
                });
            }
        } finally {
            state.admitting -= 1;
        }
        if (!socket.connected) return "You disconnected. Try rejoining the room.";

        state.active.set(socket.id, entry);
        state.visits.set(visitId, entry);
        socket.data.meeting = entry;
        socket.join(state.name);
        socket.emit("call-admitted", {
            participantId: participant.id,
            host,
            iceServers: buildIceServers(turnUrls, turnSecret, participant.id),
        });

        const participants = [...state.active.values()].map(({ socket: peer, participant: info }) => ({
            socketId: peer.id, displayName: info.displayName,
        }));
        io.to(state.name).emit("user-joined", socket.id, participants);
        for (const message of state.messages) {
            if (message.sequence > entry.since) socket.emit("chat-message", message);
        }
        sendWaitingList(state);
        return null;
    }

    io.on("connection", (socket) => {
        let pending;
        let joining = false;
        function removePending() {
            if (!pending) return;
            const { state, participant, code } = pending;
            if (state.pending.get(participant.id) === pending) state.pending.delete(participant.id);
            pending = null;
            sendWaitingList(state);
            scheduleCleanup(code, state);
        }

        socket.on("join-call", async (data, ack) => {
            if (typeof ack !== "function") return;
            if (joining || socket.data.meeting || pending) return ackError(ack, "You have already requested to join.");
            if (!tryJoin(address(socket.request))) return ackError(ack, "Too many attempts. Try again in a minute.");

            const { roomCode: code, visitId, name } = data ?? {};
            if (!roomCodeIsValid(code) || typeof visitId !== "string" || !visitPattern.test(visitId)
                || typeof name !== "string" || !safeName(name) || name.length > 80) {
                return ackError(ack, "Check the meeting code and display name, then try again.");
            }
            const guest = cookies.guest(socket.request);
            if (!guest) return ackError(ack, "Enable cookies and reload the page to join.");

            let state;
            joining = true;
            try {
                const user = await cookies.getUser(socket.request);
                const room = await findRoom(code, user, guest);
                if (!room) return ackError(ack, "This meeting could not be found.");
                if (!socket.connected) return;

                state = stateFor(code);
                for (const [id, visit] of state.visits) {
                    if (!visit.socket && Date.now() - visit.leftAt > reconnectWindow) state.visits.delete(id);
                }
                const resume = state.visits.get(visitId);
                const identity = user ? user._id.toString() : guest;
                if (resume && resume.identity !== identity) {
                    return ackError(ack, "This meeting is already open in another connection.");
                }
                if (resume?.socket?.connected) resume.socket.disconnect(true);
                const host = ownsRoom(room, user, guest);
                const joinedName = user ? (safeName(user.name) || "Member") : safeName(name);
                const entry = {
                    socket, state, code, user, host, visitId, identity,
                    hostName: resume?.hostName ?? (host ? joinedName : room.hostName),
                    since: resume?.since ?? state.sequence,
                    participant: resume?.participant ?? {
                        id: randomUUID(), displayName: fullName(state, user ? joinedName : joinedName + " (guest)"),
                    },
                };
                if (host || resume) {
                    const error = await admit(entry, host && !resume && entry.hostName !== room.hostName);
                    return error ? ackError(ack, error) : ack({ status: "admitted" });
                }
                if ([...state.pending.values()].some((request) => request.identity === identity)) {
                    return ackError(ack, "You already have a request to join this meeting.");
                }
                if (state.pending.size >= maxPending || state.active.size >= maxParticipants) {
                    return ackError(ack, "This room is full. Try again in a minute.");
                }
                entry.clearPending = removePending;
                pending = entry;
                state.pending.set(entry.participant.id, entry);
                sendWaitingList(state);
                ack({ status: "pending" });
            } catch (error) {
                console.error("Join request failed", error.name);
                ackError(ack, "Could not join the room. Try again.");
            } finally {
                joining = false;
                if (state) scheduleCleanup(code, state);
            }
        });

        socket.on("admission", async (id, approved) => {
            const meeting = socket.data.meeting;
            if (!meeting?.host || typeof id !== "string" || typeof approved !== "boolean") return;
            const { state } = meeting;
            const entry = state.pending.get(id);
            if (!entry) return;
            entry.clearPending();
            try {
                if (!approved) {
                    entry.socket.emit("call-error", "The host declined your request to join.");
                    return;
                }
                entry.since = state.sequence;
                entry.hostName = meeting.hostName;
                const error = await admit(entry);
                if (error) entry.socket.emit("call-error", error);
            } catch (error) {
                console.error("Admission failed", error.name);
                entry.socket.emit("call-error", "Could not join the room. Try again.");
            } finally {
                scheduleCleanup(entry.code, state);
            }
        });

        socket.on("signal", (target, payload) => {
            const meeting = socket.data.meeting;
            if (!meeting || !sendSignal(socket.id) || typeof target !== "string" || target === socket.id) return;
            if (!meeting.state.active.has(target)) return;
            const signal = safeSignal(payload);
            if (signal) io.to(target).emit("signal", socket.id, signal);
        });

        socket.on("chat-message", (value, ack) => {
            if (typeof ack !== "function") return;
            const meeting = socket.data.meeting;
            const text = typeof value === "string" ? value.trim() : "";
            if (!meeting || !text || text.length > 2000 || !postChat(meeting.identity)) {
                return ackError(ack, "Could not send the message. Check the length or try again shortly.");
            }
            const { state, participant } = meeting;
            const message = {
                id: randomUUID(), text, sender: participant.displayName, senderId: participant.id, sequence: ++state.sequence,
            };
            state.messages.push(message);
            if (state.messages.length > maxChatHistory) state.messages.shift();
            io.to(state.name).emit("chat-message", message);
            ack({ status: "sent" });
        });

        socket.on("disconnecting", () => {
            removePending();
            const meeting = socket.data.meeting;
            if (!meeting) return;
            const { state, code, visitId } = meeting;
            state.active.delete(socket.id);
            state.visits.set(visitId, {
                identity: meeting.identity, participant: meeting.participant, hostName: meeting.hostName,
                since: meeting.since, leftAt: Date.now(),
            });
            socket.to(state.name).emit("user-left", socket.id);
            scheduleCleanup(code, state);
        });
    });

    return io;
}
