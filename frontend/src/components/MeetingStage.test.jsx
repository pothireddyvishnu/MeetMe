import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import MeetingStage from "./MeetingStage";

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

function renderStage(props = {}) {
    return render(
        <MeetingStage
            roomCode="meet1234"
            displayName="Host"
            videos={[]}
            connectionStatus="waiting"
            admitted
            waitingList={[]}
            {...props}
        />,
    );
}

function setClipboard(writeText) {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
}

afterEach(() => {
    vi.useRealTimers();
    if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
    else delete navigator.clipboard;
});

test("shows copy confirmation for three seconds after the latest successful copy", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue();
    setClipboard(writeText);
    renderStage();
    const copy = screen.getByRole("button", { name: "Copy invite" });

    await act(async () => { fireEvent.click(copy); });
    expect(writeText).toHaveBeenCalledWith(new URL("/room/meet1234", window.location.origin).href);
    expect(screen.getByText("Invite link copied.")).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(2500); });
    await act(async () => { fireEvent.click(copy); });
    act(() => { vi.advanceTimersByTime(2999); });
    expect(screen.getByText("Invite link copied.")).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.queryByText("Invite link copied.")).not.toBeInTheDocument();
});

test("offers a dismissible manual copy dialog when the clipboard is blocked", async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error("Clipboard unavailable")));
    renderStage();
    const copy = screen.getByRole("button", { name: "Copy invite" });
    copy.focus();
    fireEvent.click(copy);

    const dialog = await screen.findByRole("dialog", { name: "Copy invite link" });
    expect(within(dialog).getByRole("textbox")).toHaveValue(new URL("/room/meet1234", window.location.origin).href);
    expect(screen.queryByText("Invite link copied.")).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(copy).toHaveFocus();
});
