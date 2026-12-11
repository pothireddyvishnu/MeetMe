import { createHash, randomBytes } from "node:crypto";
import { Session } from "../models/session.model.js";
import { User } from "../models/user.model.js";

const sessionLifetime = 7 * 24 * 60 * 60 * 1000;
const guestLifetime = 30 * 24 * 60 * 60 * 1000;
const tokenPattern = /^[a-f0-9]{64}$/;

export function digest(value) {
    return createHash("sha256").update(value).digest("hex");
}

export function sessionCookies(secure) {
    const prefix = secure ? "__Host-" : "";
    const sessionName = prefix + "meetme_session";
    const guestName = prefix + "meetme_guest";
    const options = { httpOnly: true, secure, sameSite: "lax", path: "/" };

    function cookie(request, name) {
        for (const field of (request.headers.cookie ?? "").split(";")) {
            const [key, value] = field.trim().split("=", 2);
            if (key === name && tokenPattern.test(value ?? "")) return value;
        }
        return null;
    }

    return {
        async getUser(request) {
            const token = cookie(request, sessionName);
            if (!token) return null;
            const session = await Session.findOne({
                digest: digest(token),
                expiresAt: { $gt: new Date() },
            }).lean();
            return session ? User.findById(session.userId).select("name username").lean() : null;
        },
        async issue(response, userId) {
            const token = randomBytes(32).toString("hex");
            await Session.create({ digest: digest(token), userId, expiresAt: new Date(Date.now() + sessionLifetime) });
            response.cookie(sessionName, token, { ...options, maxAge: sessionLifetime });
        },
        async revoke(request, response) {
            const token = cookie(request, sessionName);
            if (token) await Session.deleteOne({ digest: digest(token) });
            response.clearCookie(sessionName, options);
        },
        guest(request, response) {
            let token = cookie(request, guestName);
            if (!token && response) {
                token = randomBytes(32).toString("hex");
                response.cookie(guestName, token, { ...options, maxAge: guestLifetime });
            }
            return token ? digest(token) : null;
        },
    };
}
