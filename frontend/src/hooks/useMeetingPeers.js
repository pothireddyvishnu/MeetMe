import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { cameraEncoding } from "../utils/meetingVideo";

async function updateOutgoingTracks(peer, stream, sharingScreen, preferResolution) {
    if (!peer.videoSender || !peer.audioSender || peer.connection.signalingState === "closed") return;
    const video = stream?.getVideoTracks()[0] ?? null;
    const audio = stream?.getAudioTracks()[0] ?? null;

    if (peer.videoSender.track !== video) await peer.videoSender.replaceTrack(video);
    if (peer.audioSender.track !== audio) await peer.audioSender.replaceTrack(audio);

    const params = peer.videoSender.getParameters();
    if (params.encodings?.length) {
        const [encoding] = params.encodings;
        if (sharingScreen) {
            encoding.maxBitrate = 2_500_000;
            encoding.maxFramerate = 30;
            params.degradationPreference = "maintain-resolution";
        } else {
            Object.assign(encoding, cameraEncoding);
            params.degradationPreference = preferResolution ? "maintain-resolution" : "balanced";
        }
        await peer.videoSender.setParameters(params);
    }
}

function createVisitId() {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export default function useMeetingPeers(roomCode, displayName, onMessage) {
    const socketRef = useRef(null);
    const visitId = useRef(null);
    const peers = useRef(new Map());
    const outgoing = useRef({ stream: null, sharingScreen: false, cameraOn: false });
    const [videos, setVideos] = useState([]);
    const [joinStatus, setJoinStatus] = useState("connecting");
    const [mediaStatus, setMediaStatus] = useState("waiting");
    const [mediaTimedOut, setMediaTimedOut] = useState(false);
    const [joinError, setJoinError] = useState("");
    const [waitingList, setWaitingList] = useState([]);

    useEffect(() => {
        if (joinStatus !== "admitted" || mediaStatus !== "media-connecting") return;
        const timer = setTimeout(() => setMediaTimedOut(true), 15_000);
        return () => clearTimeout(timer);
    }, [joinStatus, mediaStatus]);

    const setOutgoingStream = useCallback((stream, sharingScreen = false) => {
        const camera = stream?.getVideoTracks()[0];
        const cameraOn = Boolean(!sharingScreen && camera?.readyState === "live" && camera.enabled);
        const sourceChanged = outgoing.current.sharingScreen !== sharingScreen || outgoing.current.cameraOn !== cameraOn;
        outgoing.current = { stream, sharingScreen, cameraOn };
        for (const [id, peer] of peers.current) {
            if (sourceChanged && socketRef.current?.connected) {
                socketRef.current.emit("signal", id, { sharingScreen, cameraOn });
            }
            peer.updates = peer.updates.then(() => {
                return updateOutgoingTracks(peer, stream, sharingScreen, peers.current.size === 1);
            }).catch((error) => console.warn("Could not update outgoing media", error));
        }
    }, []);

    const connect = useCallback(() => {
        if (socketRef.current) return;
        visitId.current ??= createVisitId();

        const connections = peers.current;
        const socket = io({ autoConnect: false });
        socketRef.current = socket;
        let iceServers = [];
        let participantId;
        let wasAdmitted = false;

        function emitSignal(id, signal) {
            if (socket.connected) socket.emit("signal", id, signal);
        }

        function updateMediaStatus() {
            const states = [...connections.values()].map(({ connection }) => connection.connectionState);
            let status = "waiting";
            if (states.length > 0) {
                if (states.every((state) => state === "connected")) status = "connected";
                else if (states.includes("failed")) status = "media-failed";
                else status = "media-connecting";
            }
            if (status !== "media-connecting") setMediaTimedOut(false);
            setMediaStatus(status);
        }

        function ensurePeer(id, displayName) {
            const existing = connections.get(id);
            if (existing) return existing;

            const connection = new RTCPeerConnection({ iceServers });
            const stream = new MediaStream();
            const peer = {
                connection,
                pendingIce: [],
                signals: Promise.resolve(),
                updates: Promise.resolve(),
                sharingScreen: false,
                cameraOn: false,
            };
            connections.set(id, peer);
            setVideos((previous) => [
                ...previous, { socketId: id, stream, sharingScreen: false, cameraOn: false, displayName },
            ]);
            updateMediaStatus();

            connection.onconnectionstatechange = () => {
                if (connections.get(id) === peer) updateMediaStatus();
            };
            connection.onicecandidate = ({ candidate }) => {
                if (candidate && connections.get(id) === peer) emitSignal(id, { ice: candidate.toJSON() });
            };
            connection.ontrack = ({ track }) => stream.addTrack(track);
            return peer;
        }

        async function sendDescription(id, peer, description) {
            await peer.connection.setLocalDescription(description);
            emitSignal(id, {
                sdp: peer.connection.localDescription.toJSON(),
                sharingScreen: outgoing.current.sharingScreen,
                cameraOn: outgoing.current.cameraOn,
            });
        }

        function prepareOutgoing(peer) {
            peer.updates = peer.updates.then(() => {
                const { stream, sharingScreen } = outgoing.current;
                return updateOutgoingTracks(peer, stream, sharingScreen, connections.size === 1);
            }).catch((error) => console.warn("Could not initialize outgoing media", error));
            return peer.updates;
        }

        function failJoin(message) {
            setJoinError(message);
            setJoinStatus("join-failed");
        }

        socket.on("call-admitted", (meeting) => {
            iceServers = meeting.iceServers;
            participantId = meeting.participantId;
            wasAdmitted = true;
            setJoinError("");
            setJoinStatus("admitted");
        });

        socket.on("user-joined", (newId, participants) => {
            // Only the newcomer sends offers. Existing links stay connected.
            if (participants.length > 1 && typeof RTCPeerConnection !== "function") {
                setMediaStatus("media-failed");
                return;
            }
            const isNewcomer = newId === socket.id;
            const wasOneToOne = connections.size === 1;
            for (const { socketId: id, displayName: name } of participants) {
                if (id === socket.id || (!isNewcomer && id !== newId)) continue;
                const peer = ensurePeer(id, name);
                if (isNewcomer && !peer.videoSender) {
                    const encoding = outgoing.current.sharingScreen ? {} : cameraEncoding;
                    peer.videoSender = peer.connection.addTransceiver("video", { sendEncodings: [encoding] }).sender;
                    peer.audioSender = peer.connection.addTransceiver("audio").sender;
                    prepareOutgoing(peer).then(async () => {
                        await sendDescription(id, peer, await peer.connection.createOffer());
                    }).catch((error) => console.warn("Could not offer a connection", error));
                }
            }
            if (wasOneToOne && connections.size > 1) {
                for (const peer of connections.values()) prepareOutgoing(peer);
            }
        });

        socket.on("signal", (id, { sdp, ice, sharingScreen, cameraOn }) => {
            const peer = connections.get(id);
            if (!peer) return;

            peer.signals = peer.signals.then(async () => {
                if (connections.get(id) !== peer) return;
                const nextSharing = typeof sharingScreen === "boolean" ? sharingScreen : peer.sharingScreen;
                const nextCamera = typeof cameraOn === "boolean" ? cameraOn : peer.cameraOn;
                if (peer.sharingScreen !== nextSharing || peer.cameraOn !== nextCamera) {
                    peer.sharingScreen = nextSharing;
                    peer.cameraOn = nextCamera;
                    setVideos((previous) => previous.map((video) => video.socketId === id
                        ? { ...video, sharingScreen: nextSharing, cameraOn: nextCamera }
                        : video));
                }
                const { connection } = peer;
                if (sdp) {
                    await connection.setRemoteDescription(sdp);
                    for (const candidate of peer.pendingIce.splice(0)) {
                        await connection.addIceCandidate(candidate);
                    }
                    if (sdp.type === "offer") {
                        for (const transceiver of connection.getTransceivers()) {
                            transceiver.direction = "sendrecv";
                            if (transceiver.receiver.track.kind === "video") {
                                peer.videoSender = transceiver.sender;
                            } else {
                                peer.audioSender = transceiver.sender;
                            }
                        }
                        await prepareOutgoing(peer);
                        await sendDescription(id, peer, await connection.createAnswer());
                    }
                    await prepareOutgoing(peer);
                }
                if (ice) {
                    if (connection.remoteDescription) await connection.addIceCandidate(ice);
                    else peer.pendingIce.push(ice);
                }
            }).catch((error) => console.warn("Could not apply meeting signaling", error));
        });

        function clearPeers() {
            for (const peer of connections.values()) peer.connection.close();
            connections.clear();
            setVideos([]);
            setWaitingList([]);
            updateMediaStatus();
        }

        socket.on("user-left", (id) => {
            connections.get(id)?.connection.close();
            connections.delete(id);
            if (connections.size === 1) {
                for (const peer of connections.values()) prepareOutgoing(peer);
            }
            setVideos((previous) => previous.filter(({ socketId }) => socketId !== id));
            updateMediaStatus();
        });
        socket.on("chat-message", (entry) => onMessage(entry, entry.senderId === participantId));
        socket.on("waiting-list", setWaitingList);
        socket.on("call-error", failJoin);
        socket.on("disconnect", (reason) => {
            clearPeers();
            if (reason === "io server disconnect") failJoin("Your room connection ended. Try again.");
            else setJoinStatus("reconnecting");
        });
        socket.on("connect_error", () => setJoinStatus(wasAdmitted ? "reconnecting" : "signaling-failed"));
        socket.on("connect", () => {
            setJoinStatus("connecting");
            socket.timeout(10_000).emit("join-call", { roomCode, name: displayName, visitId: visitId.current }, (error, result) => {
                if (error) {
                    if (socket.connected) failJoin("Could not reach the room. Try again.");
                } else if (result.error) failJoin(result.error);
                else if (result.status === "pending") setJoinStatus("pending");
            });
        });
        socket.connect();
    }, [displayName, onMessage, roomCode]);

    function retry() {
        const socket = socketRef.current;
        if (!socket) return;
        setJoinError("");
        setJoinStatus("reconnecting");
        if (socket.connected) socket.disconnect();
        socket.connect();
    }

    function decideAdmission(id, approved) {
        if (socketRef.current?.connected) socketRef.current.emit("admission", id, approved);
    }

    async function sendMessage(text) {
        const socket = socketRef.current;
        if (!socket?.connected || joinStatus !== "admitted") return "Couldn’t send. Check your connection and try again.";
        try {
            const result = await socket.timeout(5_000).emitWithAck("chat-message", text);
            return result.error ?? null;
        } catch {
            return "Couldn’t confirm delivery. Check your connection and try again.";
        }
    }

    useEffect(() => {
        const connections = peers.current;
        return () => {
            const socket = socketRef.current;
            socketRef.current = null;
            socket?.removeAllListeners();
            socket?.disconnect();
            for (const peer of connections.values()) peer.connection.close();
            connections.clear();
        };
    }, []);

    const connectionStatus = joinStatus === "admitted"
        ? (mediaTimedOut && mediaStatus === "media-connecting" ? "media-failed" : mediaStatus)
        : joinStatus;
    return {
        videos, connectionStatus, joinError, admitted: joinStatus === "admitted", waitingList,
        connect, retry, setOutgoingStream, sendMessage, decideAdmission,
    };
}
