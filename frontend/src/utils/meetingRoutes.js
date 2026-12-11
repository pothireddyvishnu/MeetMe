import { apiRequest } from "./api";

export function isMeetingCode(code) {
    return typeof code === "string" && /^[a-z0-9]{8,64}$/i.test(code);
}

export function meetingPath(code) {
    return `/room/${encodeURIComponent(code)}`;
}

export async function newMeetingPath() {
    const { code } = await apiRequest("/rooms", { method: "POST" });
    return meetingPath(code);
}
