import { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import HistoryRounded from "@mui/icons-material/HistoryRounded";
import VideocamRounded from "@mui/icons-material/VideocamRounded";
import { AuthContext } from "../contexts/AuthContext";
import { isMeetingCode, meetingPath } from "../utils/meetingRoutes";
import styles from "../styles/history.module.css";

const meetingDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function MeetingHistory() {
    const { getHistoryOfUser } = useContext(AuthContext);
    const { hash } = useLocation();
    const heading = useRef(null);
    const [meetings, setMeetings] = useState([]);
    const [status, setStatus] = useState("loading");
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (hash !== "#meeting-history") return;
        heading.current?.focus({ preventScroll: true });
        heading.current?.scrollIntoView?.();
    }, [hash]);

    useEffect(() => {
        let active = true;

        async function fetchHistory() {
            try {
                const history = await getHistoryOfUser();
                if (active) {
                    setMeetings(history);
                    setStatus("ready");
                }
            } catch {
                if (!active) return;

                setStatus("error");
            }
        }

        fetchHistory();
        return () => {
            active = false;
        };
    }, [attempt, getHistoryOfUser]);

    function retry() {
        setStatus("loading");
        setAttempt((previous) => previous + 1);
    }

    return (
        <section id="meeting-history" className={styles.section} aria-labelledby="history-heading">
            <h2 id="history-heading" ref={heading} tabIndex={-1}>Meeting history</h2>
            <p className={styles.subtitle}>Find and rejoin rooms you’ve visited.</p>

            {status === "loading" && (
                <p className={styles.panel} role="status">Loading meeting history…</p>
            )}

            {status === "error" && (
                <div className={styles.panel}>
                    <p role="alert">Couldn’t load your meeting history.</p>
                    <button type="button" className={styles.action} onClick={retry}>
                        Try again
                    </button>
                </div>
            )}

            {status === "ready" && meetings.length === 0 && (
                <div className={styles.panel}>
                    <span className={styles.roomIcon}><HistoryRounded /></span>
                    <h3>No meetings yet</h3>
                    <p>Rooms you join will appear here.</p>
                    <Link to="/home" className={styles.action}>Go to Home</Link>
                </div>
            )}

            {status === "ready" && meetings.length > 0 && (
                <ul className={styles.list} aria-label="Previous meetings">
                    {meetings.map(({ _id, meetingCode, joinedAt, hostName }) => {
                        const date = new Date(joinedAt);
                        return (
                            <li key={_id} className={styles.row}>
                                <div className={styles.meeting}>
                                    <span className={styles.roomIcon}><VideocamRounded /></span>
                                    <div className={styles.roomDetails}>
                                        <strong>{meetingCode}</strong>
                                        {joinedAt && Number.isFinite(date.getTime()) && (
                                            <time dateTime={date.toISOString()}>{meetingDate.format(date)}</time>
                                        )}
                                    </div>
                                </div>
                                <p className={styles.host}>
                                    {hostName ? <>Hosted by <strong>{hostName}</strong></> : "Host name unavailable"}
                                </p>
                                {isMeetingCode(meetingCode) && (
                                    <Link
                                        to={meetingPath(meetingCode)}
                                        className={styles.action}
                                        aria-label={`Rejoin ${meetingCode}`}
                                    >
                                        Rejoin <ArrowForwardRounded />
                                    </Link>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
