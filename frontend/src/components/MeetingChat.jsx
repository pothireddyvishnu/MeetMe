import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ChatBubbleOutlineRounded from "@mui/icons-material/ChatBubbleOutlineRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import SendRounded from "@mui/icons-material/SendRounded";
import ThemeToggle from "./ThemeToggle";
import styles from "../styles/meetingChat.module.css";

export default function MeetingChat({ messages, draft, onDraftChange, onSend, onClose }) {
    const panel = useRef(null);
    const log = useRef(null);
    const followLatest = useRef(true);
    const [sendError, setSendError] = useState("");
    const [sending, setSending] = useState(false);

    useEffect(() => {
        panel.current?.focus();
    }, []);

    useLayoutEffect(() => {
        const list = log.current;
        if (followLatest.current || messages.at(-1)?.fromSelf) {
            list.scrollTop = list.scrollHeight;
        }
    }, [messages]);

    async function submit(event) {
        event.preventDefault();
        const text = draft.trim();
        if (!text || sending) return;
        setSending(true);
        setSendError(await onSend(text));
        setSending(false);
    }

    return (
        <aside
            id="meeting-chat"
            className={styles.panel}
            aria-labelledby="meeting-chat-heading"
            ref={panel}
            tabIndex={-1}
            onKeyDown={(event) => {
                if (event.key === "Escape") onClose();
            }}
        >
            <header className={styles.header}>
                <h2 id="meeting-chat-heading">Meeting chat</h2>
                <div className={styles.headerActions}>
                    <ThemeToggle />
                    <button type="button" className={styles.close} aria-label="Close chat panel" onClick={onClose}>
                        <CloseRounded />
                    </button>
                </div>
            </header>

            <div
                className={styles.log}
                role="log"
                aria-label="Chat messages"
                ref={log}
                onScroll={(event) => {
                    const list = event.currentTarget;
                    followLatest.current = list.scrollHeight - list.scrollTop - list.clientHeight < 32;
                }}
            >
                {messages.length > 0 ? (
                    <ul className={styles.messages}>
                        {messages.map(({ id, sender, data, fromSelf }) => (
                            <li className={styles.message} data-own={fromSelf} key={id}>
                                <span>{fromSelf ? "You" : sender}</span>
                                <p>{data}</p>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className={styles.empty}>
                        <ChatBubbleOutlineRounded />
                        <p>No messages yet</p>
                    </div>
                )}
            </div>

            <form className={styles.composer} onSubmit={submit}>
                {sendError && <p className={styles.error} role="alert">{sendError}</p>}
                <div className={styles.inputRow}>
                    <input
                        aria-label="Message"
                        placeholder="Write a message"
                        value={draft}
                        maxLength={2000}
                        onChange={(event) => {
                            setSendError("");
                            onDraftChange(event.target.value);
                        }}
                    />
                    <button type="submit" className={styles.send} disabled={!draft.trim() || sending} aria-label="Send message">
                        <SendRounded />
                    </button>
                </div>
            </form>
        </aside>
    );
}
