import express from "express";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import helmet from "helmet";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { connectToSocket } from "./controllers/socketManager.js";
import { createRoom } from "./controllers/rooms.js";
import { userRoutes } from "./routes/users.routes.js";
import { acceptsOrigin, clientAddress } from "./security/request.js";
import { sessionCookies } from "./security/session.js";
import { Session } from "./models/session.model.js";
import { User } from "./models/user.model.js";
import { Meeting } from "./models/meeting.model.js";
import { Room } from "./models/room.model.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

async function start() {
    const mongoUri = process.env.MONGO_URI?.trim();
    if (!mongoUri || mongoUri.includes("<db_password>")) {
        throw new Error("Set MONGO_URI in backend/.env or in the environment.");
    }
    const origin = process.env.PUBLIC_ORIGIN?.trim();
    const publicUrl = origin ? new URL(origin) : null;
    const production = process.env.NODE_ENV === "production";
    if (publicUrl && (!["http:", "https:"].includes(publicUrl.protocol)
        || publicUrl.username || publicUrl.password
        || (production && publicUrl.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(publicUrl.hostname)))) {
        throw new Error("Use an HTTPS PUBLIC_ORIGIN for production.");
    }
    const publicOrigin = publicUrl?.origin;
    const secure = publicUrl ? publicUrl.protocol === "https:" : production;
    const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
    if (!Number.isInteger(proxyHops) || proxyHops < 0) throw new Error("TRUST_PROXY_HOPS must be a nonnegative integer.");
    const turnUrls = (process.env.TURN_URLS ?? "").split(",").map((url) => url.trim()).filter(Boolean);
    const turnSecret = process.env.TURN_SHARED_SECRET?.trim();
    if (turnUrls.some((url) => !/^turns?:[^\s/@]+$/i.test(url)) || Boolean(turnUrls.length) !== Boolean(turnSecret)) {
        throw new Error("Set TURN_URLS and TURN_SHARED_SECRET together with valid TURN URLs.");
    }

    const app = express();
    const server = createServer(app);
    const cookies = sessionCookies(secure);
    const address = (request) => clientAddress(request, proxyHops);
    const frontend = resolve(process.env.FRONTEND_DIST || fileURLToPath(new URL("../../frontend/dist", import.meta.url)));

    app.use(helmet({
        contentSecurityPolicy: { directives: { upgradeInsecureRequests: secure ? [] : null } },
        strictTransportSecurity: secure,
    }));

    app.use("/api", (req, res, next) => {
        res.set("Cache-Control", "no-store");
        if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && !acceptsOrigin(req, publicOrigin)) {
            return res.status(403).json({ message: "This origin is not allowed." });
        }
        next();
    });
    app.use("/api", express.json({ limit: "16kb" }));
    app.get("/api/health", (_req, res) => {
        const ready = mongoose.connection.readyState === 1;
        res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "unavailable" });
    });
    app.use("/api/v1/users", userRoutes(cookies, address));
    app.post("/api/v1/rooms", createRoom(cookies, address));
    app.use("/api", (_req, res) => res.status(404).json({ message: "Endpoint not found." }));

    if (existsSync(resolve(frontend, "index.html"))) {
        app.use(express.static(frontend));
        app.get("/{*path}", (req, res, next) => {
            if (req.path.startsWith("/assets/") || !req.accepts("html")) return next();
            res.sendFile(resolve(frontend, "index.html"));
        });
    }
    app.use((error, _req, res, next) => {
        if (res.headersSent) return next(error);
        const status = [400, 413, 415].includes(error.status) ? error.status : 500;
        if (status === 500) console.error("Request failed", error.name);
        res.status(status).json({ message: status === 500 ? "Something went wrong. Try again." : "Invalid request." });
    });

    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000 });
    await Promise.all([User.init(), Session.init(), Meeting.init(), Room.init()]);
    connectToSocket(server, { cookies, address, publicOrigin, turnUrls, turnSecret });

    const port = Number(process.env.PORT ?? 8000);
    server.listen(port, process.env.HOST ?? "0.0.0.0", () => {
        console.log("MeetMe listening on port", server.address().port);
        if (secure && !turnUrls.length) console.warn("TURN relay is not configured.");
    });
}

start().catch((error) => {
    console.error("MeetMe could not start:", error.name, error.name === "Error" ? error.message : "");
    process.exitCode = 1;
    mongoose.disconnect();
});
