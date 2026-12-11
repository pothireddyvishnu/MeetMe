import { createHmac, randomBytes } from "node:crypto";
import { Room } from "../models/room.model.js";
import { Meeting } from "../models/meeting.model.js";
import { createRateLimiter } from "../security/request.js";

const roomCodePattern = /^[a-z0-9]{8,64}$/i;
const allowCreate = createRateLimiter(20, 60_000);

export function roomCodeIsValid(code) {
    return typeof code === "string" && roomCodePattern.test(code);
}

async function insertRoom(code, user, guest) {
    const owner = user ? { ownerUserId: user._id } : { ownerGuest: guest };
    return Room.findOneAndUpdate({ code }, { $setOnInsert: owner }, { upsert: true, returnDocument: "after" }).lean();
}

export function createRoom(cookies, address) {
    return async (req, res) => {
        if (!allowCreate(address(req))) {
            return res.status(429).json({ message: "Too many rooms created. Please try again in a minute." });
        }
        const user = await cookies.getUser(req);
        const guest = cookies.guest(req, res);
        const code = randomBytes(12).toString("hex");
        // A unique index prevents a second creator from taking ownership.
        const room = await Room.create({ code, ...(user ? { ownerUserId: user._id } : { ownerGuest: guest }) });
        res.status(201).json({ code: room.code });
    };
}

export async function findRoom(code, user, guest) {
    const room = await Room.findOne({ code }).lean();
    if (room) return room;

    // Original guest invites were eight characters. Keep custom historical codes usable as well.
    const firstVisit = await Meeting.findOne({ meetingCode: code }).sort({ joinedAt: 1 }).select("userId").lean();
    if (code.length === 8 || firstVisit) {
        const owner = firstVisit ? { _id: firstVisit.userId } : user;
        try {
            return await insertRoom(code, owner, guest);
        } catch (error) {
            if (error.code !== 11000) throw error;
            return Room.findOne({ code }).lean();
        }
    }
    return null;
}

export function ownsRoom(room, user, guest) {
    return Boolean(user && room.ownerUserId?.equals(user._id)
        || guest && room.ownerGuest === guest);
}

export function buildIceServers(turnUrls, turnSecret, participantId) {
    const servers = [{ urls: "stun:stun.l.google.com:19302" }];
    if (turnUrls.length) {
        const expires = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
        const username = `${expires}:${participantId}`;
        const credential = createHmac("sha1", turnSecret).update(username).digest("base64");
        servers.push({ urls: turnUrls, username, credential });
    }
    return servers;
}
