import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { User } from "../models/user.model.js";
import { Meeting } from "../models/meeting.model.js";
import { Room } from "../models/room.model.js";
import { createRateLimiter } from "../security/request.js";

const allowLoginIp = createRateLimiter(30, 15 * 60_000);
const allowLoginAccount = createRateLimiter(8, 15 * 60_000);
const allowRegistration = createRateLimiter(8, 60 * 60_000);
const unknownPasswordHash = await bcrypt.hash(randomBytes(24).toString("hex"), 10);

function normalizeName(value) {
    const name = typeof value === "string" ? value.trim() : "";
    return name.length >= 1 && name.length <= 80 ? name : null;
}

function validUsername(username) {
    return typeof username === "string" && username.trim().length > 0 && username.length <= 100;
}

function validPassword(password) {
    return typeof password === "string" && password.length > 0 && Buffer.byteLength(password) <= 72;
}

function accountDetails(user) {
    return user ? { name: user.name, username: user.username } : null;
}

export function userController(cookies, address) {
    return {
        async login(req, res) {
            const { username, password } = req.body ?? {};
            if (typeof username !== "string" || !username.trim()
                || typeof password !== "string" || !password.length) {
                return res.status(400).json({ message: "Enter a valid username and password." });
            }
            if (!allowLoginIp(address(req)) || !allowLoginAccount(username.toLowerCase())) {
                return res.status(429).json({ message: "Too many sign-in attempts. Try again in 15 minutes." });
            }

            const user = await User.findOne({ username }).select("+password").lean();
            // Older accounts can have a password bcrypt historically truncated at 72 bytes.
            const matches = await bcrypt.compare(password, user?.password ?? unknownPasswordHash);
            if (!user || !matches) {
                return res.status(401).json({ message: "Invalid username or password." });
            }

            await cookies.revoke(req, res);
            await cookies.issue(res, user._id);
            res.json({ user: accountDetails(user) });
        },

        async register(req, res) {
            if (!allowRegistration(address(req))) {
                return res.status(429).json({ message: "Too many registration attempts. Try again later." });
            }
            const { name, username, password } = req.body ?? {};
            const fullName = normalizeName(name);
            if (!fullName
                || !validUsername(username) || username !== username.trim() || !validPassword(password)
                || password.length < 10 || !password.trim()) {
                return res.status(400).json({
                    message: "Enter a name and username without extra spaces, and a password of at least 10 characters and at most 72 bytes.",
                });
            }
            try {
                const hashedPassword = await bcrypt.hash(password, 10);
                await User.create({ name: fullName, username, password: hashedPassword });
            } catch (error) {
                if (error.code !== 11000) throw error;
                return res.status(409).json({ message: "This username is already in use." });
            }
            res.status(201).json({ message: "User registered" });
        },

        async session(req, res) {
            cookies.guest(req, res);
            res.json({ user: accountDetails(await cookies.getUser(req)) });
        },

        async updateProfile(req, res) {
            const currentUser = await cookies.getUser(req);
            if (!currentUser) return res.status(401).json({ message: "Sign in to update your name." });

            const name = normalizeName(req.body?.name);
            if (!name) return res.status(400).json({ message: "Enter a full name between 1 and 80 characters." });

            const user = await User.findByIdAndUpdate(
                currentUser._id,
                { $set: { name } },
                { returnDocument: "after", runValidators: true },
            ).select("name username").lean();
            if (!user) return res.status(401).json({ message: "Sign in to update your name." });

            res.json({ user: accountDetails(user) });
        },

        async logout(req, res) {
            await cookies.revoke(req, res);
            res.sendStatus(204);
        },

        async getUserHistory(req, res) {
            const user = await cookies.getUser(req);
            if (!user) return res.status(401).json({ message: "Sign in to see your meeting history." });

            const meetings = await Meeting.find({ userId: user._id })
                .select("meetingCode joinedAt hostName")
                .sort({ joinedAt: -1 })
                .lean();
            const codesWithoutHost = [...new Set(
                meetings.filter(({ hostName }) => !hostName).map(({ meetingCode }) => meetingCode),
            )];
            if (!codesWithoutHost.length) return res.json(meetings);

            const rooms = await Room.find({ code: { $in: codesWithoutHost } })
                .select("code hostName ownerUserId")
                .populate("ownerUserId", "name")
                .lean();
            const hostByCode = new Map(rooms.map((room) => [room.code, room.hostName || room.ownerUserId?.name]));
            res.json(meetings.map((meeting) => ({
                ...meeting,
                hostName: meeting.hostName || hostByCode.get(meeting.meetingCode) || null,
            })));
        },
    };
}
