import { isIP } from "node:net";

export function acceptsOrigin(request, publicOrigin) {
    const { origin, host } = request.headers;
    if (!origin) return true;
    try {
        const url = new URL(origin);
        return publicOrigin
            ? url.origin === publicOrigin
            : (url.protocol === "http:" || url.protocol === "https:") && url.host === host;
    } catch {
        return false;
    }
}

export function clientAddress(request, trustedProxyHops) {
    const forwarded = typeof request.headers["x-forwarded-for"] === "string"
        ? request.headers["x-forwarded-for"].split(",").map((entry) => entry.trim())
        : [];
    const address = forwarded.at(-trustedProxyHops);
    return trustedProxyHops > 0 && isIP(address ?? "")
        ? address
        : request.socket.remoteAddress ?? "unknown";
}

export function createRateLimiter(limit, windowMs, capacity = 20_000) {
    const windows = new Map();
    const cleanup = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of windows) {
            if (entry.until <= now) windows.delete(key);
        }
    }, windowMs);
    cleanup.unref();

    return (key) => {
        const now = Date.now();
        const entry = windows.get(key);
        if (entry && entry.until > now) {
            if (entry.count >= limit) return false;
            entry.count += 1;
            return true;
        }
        if (!entry && windows.size >= capacity) return false;
        windows.set(key, { count: 1, until: now + windowMs });
        return true;
    };
}
