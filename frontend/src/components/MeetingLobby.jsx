import { Link } from "react-router-dom";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import MicNoneRounded from "@mui/icons-material/MicNoneRounded";
import MicOffRounded from "@mui/icons-material/MicOffRounded";
import VideocamRounded from "@mui/icons-material/VideocamRounded";
import VideocamOffRounded from "@mui/icons-material/VideocamOffRounded";
import BrandLink from "./BrandLink";
import ThemeToggle from "./ThemeToggle";
import cameraStyles from "../styles/cameraStatus.module.css";
import styles from "../styles/meetingLobby.module.css";

export default function MeetingLobby({
    roomCode, exitPath, previewRef, camera, microphone, mediaNotice, name, accountName, onNameChange, onJoin,
}) {
    const cameraStatus = camera.checking
        ? "Checking camera…"
        : camera.available ? "Camera off" : "Camera unavailable";

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <div className={styles.headerInner}>
                    <BrandLink to={exitPath} className={styles.brand} />
                    <div className={styles.headerActions}>
                        <ThemeToggle />
                        <Link to={exitPath} className={styles.leave}>Leave lobby</Link>
                    </div>
                </div>
            </header>

            <main className={styles.lobby} aria-labelledby="lobby-heading">
                <section className={styles.details}>
                    <h1 id="lobby-heading">Join meeting</h1>
                    <p className={styles.room}>Room <b>{roomCode}</b></p>
                </section>

                <section className={styles.preview} aria-label="Camera and microphone preview">
                    <div className={styles.camera}>
                        <video ref={previewRef} autoPlay muted playsInline hidden={!camera.enabled} />
                        {!camera.enabled && (
                            <div className={styles.placeholder} role="status">
                                <VideocamOffRounded />
                                <span className={camera.checking ? undefined : cameraStyles.gradientText}>
                                    {cameraStatus}
                                </span>
                            </div>
                        )}
                    </div>
                    <div className={styles.deviceActions}>
                        <button
                            type="button"
                            aria-label="Camera on join"
                            aria-pressed={camera.enabled}
                            disabled={!camera.available}
                            onClick={camera.toggle}
                        >
                            {camera.enabled ? <VideocamRounded /> : <VideocamOffRounded />}
                            {camera.enabled ? "Camera on" : "Camera off"}
                        </button>
                        <button
                            type="button"
                            aria-label="Microphone on join"
                            aria-pressed={microphone.enabled}
                            disabled={!microphone.available}
                            onClick={microphone.toggle}
                        >
                            {microphone.enabled ? <MicNoneRounded /> : <MicOffRounded />}
                            {microphone.enabled ? "Mic on" : "Mic off"}
                        </button>
                    </div>
                    {mediaNotice && <p className={styles.mediaNotice} role="status">{mediaNotice}</p>}
                </section>

                <form onSubmit={onJoin} className={styles.form}>
                    <label htmlFor="meeting-display-name">Your name</label>
                    <p id="display-name-help">This is how others in the room will see you.</p>
                    <input
                        id="meeting-display-name"
                        aria-describedby="display-name-help"
                        autoComplete="nickname"
                        required
                        value={name}
                        readOnly={accountName}
                        maxLength={80}
                        onChange={(event) => onNameChange(event.target.value)}
                    />
                    <button type="submit" className={styles.join} disabled={!name.trim()}>
                        Join meeting <ArrowForwardRounded />
                    </button>
                </form>
            </main>
        </div>
    );
}
