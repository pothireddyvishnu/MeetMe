import { useEffect, useRef, useState } from "react";
import PeopleAltOutlined from "@mui/icons-material/PeopleAltOutlined";
import styles from "../styles/meetingStage.module.css";

export default function MeetingParticipants({ displayName, videos }) {
    const [open, setOpen] = useState(false);
    const disclosure = useRef(null);
    const toggle = useRef(null);
    const count = videos.length + 1;

    useEffect(() => {
        if (!open) return;

        function dismissOutside(event) {
            if (!disclosure.current?.contains(event.target)) setOpen(false);
        }

        function dismissWithEscape(event) {
            if (event.key !== "Escape") return;
            setOpen(false);
            toggle.current?.focus();
        }

        document.addEventListener("pointerdown", dismissOutside);
        document.addEventListener("keydown", dismissWithEscape);
        return () => {
            document.removeEventListener("pointerdown", dismissOutside);
            document.removeEventListener("keydown", dismissWithEscape);
        };
    }, [open]);

    return (
        <div ref={disclosure}>
            <button
                type="button"
                className={styles.participants}
                ref={toggle}
                aria-expanded={open}
                aria-controls="meeting-participants"
                onClick={() => setOpen((visible) => !visible)}
            >
                <PeopleAltOutlined />
                {count} {count === 1 ? "participant" : "participants"}
            </button>

            <section id="meeting-participants" className={styles.participantsPanel} aria-labelledby="participants-heading" hidden={!open}>
                <h2 id="participants-heading">Participants</h2>
                <ul tabIndex={0} aria-label="Participants in this meeting">
                    <li>
                        <span>{displayName || "You"}</span>
                        {displayName && <span className={styles.selfBadge}>You</span>}
                    </li>
                    {videos.map(({ socketId, displayName: peerName }) => (
                        <li key={socketId}>{peerName || "Participant"}</li>
                    ))}
                </ul>
            </section>
        </div>
    );
}
