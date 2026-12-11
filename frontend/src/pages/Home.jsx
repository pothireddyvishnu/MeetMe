import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "../styles/home.module.css";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import TagRounded from "@mui/icons-material/TagRounded";
import VideoCallRounded from "@mui/icons-material/VideoCallRounded";
import AccountHeader from "../components/AccountHeader";
import { isMeetingCode, meetingPath, newMeetingPath } from "../utils/meetingRoutes";

export default function HomeComponent() {
    const navigate = useNavigate();
    const [meetingCode, setMeetingCode] = useState("");
    const [meetingError, setMeetingError] = useState("");

    const [creating, setCreating] = useState(false);

    async function startMeeting() {
        setMeetingError("");
        setCreating(true);
        try {
            navigate(await newMeetingPath());
        } catch (error) {
            setMeetingError(error.status ? error.message : "Could not start the meeting. Please try again.");
            setCreating(false);
        }
    }

    const joinMeeting = (event) => {
        event.preventDefault();
        const room = meetingCode.trim();
        if (!isMeetingCode(room)) {
            setMeetingError("Enter a meeting ID of 8 to 64 characters using only letters or numbers.");
            return;
        }
        navigate(meetingPath(room));
    };

    return (
        <div className={styles.page}>
            <AccountHeader />

            <main className={styles.meetContainer}>
                <section className={styles.content} aria-labelledby="meeting-heading">
                    <h1 id="meeting-heading">Meet face to face<span>.</span></h1>
                    <p className={styles.subtitle}>
                        Join with a meeting code or start a new room and invite someone.
                    </p>

                    <div className={styles.meetingCard}>
                        <form onSubmit={joinMeeting}>
                            <label htmlFor="meeting-code">Meeting code</label>
                            <div className={styles.joinRow}>
                                <div className={styles.inputShell}>
                                    <TagRounded />
                                    <input
                                        id="meeting-code"
                                        value={meetingCode}
                                        onChange={(event) => setMeetingCode(event.target.value)}
                                        placeholder="e.g. a1b2c3d4"
                                        autoComplete="off"
                                        maxLength={64}
                                        autoCapitalize="none"
                                        spellCheck={false}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className={styles.join}
                                    disabled={!meetingCode.trim()}
                                >
                                    Join <ArrowForwardRounded />
                                </button>
                            </div>
                        </form>

                        <div className={styles.divider}>or</div>

                        <button
                            type="button"
                            className={styles.newMeeting}
                            onClick={startMeeting}
                            disabled={creating}
                        >
                            <VideoCallRounded /> Start a new meeting
                        </button>
                        {meetingError && <p className={styles.error} role="alert">{meetingError}</p>}
                    </div>
                </section>
                <div className={styles.illustration} aria-hidden="true">
                    <div className={styles.artFrame}>
                        <img src="/logo3.png" alt="" width="935" height="757" />
                    </div>
                </div>
            </main>
        </div>
    );
}
