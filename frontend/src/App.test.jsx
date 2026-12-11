import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";

const newCode = "a1b2c3d4e5f6a1b2c3d4e5f6";
let sessionUser;
let historyEntries;

beforeEach(() => {
    sessionUser = null;
    historyEntries = [];
    vi.stubGlobal("fetch", vi.fn(async (path, options) => {
        if (path === "/api/v1/users/profile") {
            expect(options.method).toBe("PATCH");
            const { name } = JSON.parse(options.body);
            sessionUser = { ...sessionUser, name };
            return { ok: true, status: 200, json: async () => ({ user: sessionUser }) };
        }
        const data = {
            "/api/v1/users/session": { user: sessionUser },
            "/api/v1/users/login": { user: { name: "Test User", username: "test" } },
            "/api/v1/users/get_all_activity": historyEntries,
            "/api/v1/rooms": { code: newCode },
        }[path];
        expect(data).toBeDefined();
        if (path.endsWith("/rooms") || path.endsWith("/login")) expect(options.method).toBe("POST");
        return { ok: true, status: 200, json: async () => data };
    }));
});

afterEach(() => {
    window.history.replaceState(null, "", "/");
    vi.unstubAllGlobals();
});

test("renders the MeetMe sign-in entry point", () => {
    render(<App />);
    expect(screen.getByRole("link", { name: "Get Started" })).toHaveAttribute("href", "/auth");
    expect(screen.queryByRole("link", { name: "My account" })).not.toBeInTheDocument();
});

test.each(["a1b2c3d4", "Room12345", "12345678", "abcdefgh"])("opens the lobby with meeting ID %s", async (id) => {
    window.history.replaceState(null, "", `/room/${id}`);
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Join meeting" })).toBeInTheDocument();
    expect(screen.getByText(id)).toBeInTheDocument();
});

test("creates a guest room with a server-issued code", async () => {
    render(<App />);
    const button = within(screen.getByRole("main")).getByRole("button", { name: "Join as Guest" });
    await vi.waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await screen.findByRole("heading", { name: "Join meeting" })).toBeInTheDocument();
    expect(window.location.pathname).toBe(`/room/${newCode}`);
});

test("rejects a short meeting ID entered on Home", async () => {
    sessionUser = { name: "Test User", username: "test" };
    window.history.replaceState(null, "", "/home");
    render(<App />);
    fireEvent.change(await screen.findByLabelText("Meeting code"), { target: { value: "abc1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Join" }));
    expect(screen.getByRole("alert")).toHaveTextContent("8 to 64 characters using only letters or numbers");
    expect(window.location.pathname).toBe("/home");
});

test("redirects an original meeting link to the new room route", async () => {
    window.history.replaceState(null, "", "/a1b2c3d4");
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Join meeting" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/room/a1b2c3d4");
});

test("requires a verified session to see meeting history", async () => {
    window.history.replaceState(null, "", "/history");
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/auth");
});

test.each([
    ["/history", "/account#meeting-history", "No meetings yet"],
    ["/account", "/account", "My account"],
])("opens %s after signing in", async (path, destination, heading) => {
    window.history.replaceState(null, "", path);
    render(<App />);
    fireEvent.change(await screen.findByLabelText("Username"), { target: { value: "test" } });
    expect(window.location.pathname).toBe("/auth");
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "example-password" } });
    fireEvent.click(within(document.querySelector("form")).getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
    expect(window.location.pathname + window.location.hash).toBe(destination);
});

test("shows the signed-in profile when My account is opened from Home", async () => {
    sessionUser = { name: "MeetMe Member", username: "meetme-member" };
    window.history.replaceState(null, "", "/home");
    render(<App />);
    const accountLink = await screen.findByRole("link", { name: "My account" });
    fireEvent.click(accountLink);

    const profile = await screen.findByRole("region", { name: "Profile" });
    expect(within(profile).getByText("MeetMe Member")).toBeInTheDocument();
    expect(within(profile).getByText("meetme-member")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My account" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "History", exact: true })).not.toBeInTheDocument();
});

test("updates the saved full name and keeps the username", async () => {
    sessionUser = { name: "MeetMe Member", username: "meetme-member" };
    window.history.replaceState(null, "", "/account");
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit name" }));
    const input = screen.getByRole("textbox", { name: "Full name" });
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a full name");

    fireEvent.change(input, { target: { value: "  Priya Rao  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByText("Name updated.")).toBeInTheDocument();
    expect(screen.getByText("Priya Rao")).toBeInTheDocument();
    expect(screen.getByText("meetme-member")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/v1/users/profile", expect.objectContaining({
        method: "PATCH", body: JSON.stringify({ name: "Priya Rao" }),
    }));
});

test("shows saved meetings and their rejoin links inside My account", async () => {
    sessionUser = { name: "MeetMe Member", username: "meetme-member" };
    historyEntries = [
        { _id: "meeting1", meetingCode: "a1b2c3d4", hostName: "Maya Rao", joinedAt: "2026-12-10T10:00:00.000Z" },
        { _id: "meeting2", meetingCode: "b1c2d3e4", joinedAt: "2026-12-09T10:00:00.000Z" },
    ];
    window.history.replaceState(null, "", "/history");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "My account" })).toBeInTheDocument();
    const history = screen.getByRole("region", { name: "Meeting history" });
    expect(await within(history).findByRole("link", { name: "Rejoin a1b2c3d4" })).toHaveAttribute("href", "/room/a1b2c3d4");
    const [recent, older] = within(history).getAllByRole("listitem");
    expect(recent).toHaveTextContent("Hosted by Maya Rao");
    expect(older).toHaveTextContent("Host name unavailable");
    expect(window.location.hash).toBe("#meeting-history");
    expect(within(history).getByRole("heading", { name: "Meeting history" })).toHaveFocus();
});

test.each(["/room", "/room/sdf", "/room/abc1234", "/room/abcd-1234", `/room/${"a".repeat(65)}`])(
    "shows the 404 page for %s",
    async (pathname) => {
        window.history.replaceState(null, "", pathname);
        render(<App />);
        expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Join meeting" })).not.toBeInTheDocument();
    }
);
