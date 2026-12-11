import { useEffect, useRef, useState } from "react";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import ContentCopyRounded from "@mui/icons-material/ContentCopyRounded";
import HourglassTopRounded from "@mui/icons-material/HourglassTopRounded";
import OpenWithRounded from "@mui/icons-material/OpenWithRounded";
import PeopleAltOutlined from "@mui/icons-material/PeopleAltOutlined";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import PersonAddAlt1Rounded from "@mui/icons-material/PersonAddAlt1Rounded";
import VideocamOffRounded from "@mui/icons-material/VideocamOffRounded";
import MeetingParticipants from "./MeetingParticipants";
import { meetingPath } from "../utils/meetingRoutes";
import cameraStyles from "../styles/cameraStatus.module.css";
import styles from "../styles/meetingStage.module.css";

const statuses = {
    connecting: "Connecting…",
    pending: "Waiting for the host",
    waiting: "Room ready",
    connected: "Connected",
    "media-connecting": "Connecting media…",
    "media-failed": "Media connection unavailable",
    "join-failed": "Couldn’t join",
    "signaling-failed": "Couldn’t reach the meeting server",
    reconnecting: "Reconnecting…",
};

const copyConfirmationDuration = 3000;

const corners = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];

export default function MeetingStage({
    roomCode, displayName, videos, connectionStatus, admitted, joinError, mediaError,
    waitingList, onAdmission, onRetry, localVideoRef, sharingScreen, screenStream, cameraVisible, cameraStatus,
}) {
    const [copyFeedback, setCopyFeedback] = useState(null);
    const [previewPosition, setPreviewPosition] = useState(corners[2]);
    const workspace = useRef(null);
    const selfPreview = useRef(null);
    const drag = useRef(null);
    const invite = new URL(meetingPath(roomCode), window.location.origin).href;
    const waitingForPeers = videos.length === 0;
    const featuredShare = sharingScreen ? null : videos.find((peer) => peer.sharingScreen);
    const presenting = sharingScreen || Boolean(featuredShare);
    const galleryVideos = featuredShare
        ? videos.filter(({ socketId }) => socketId !== featuredShare.socketId)
        : videos;
    const showFilmstrip = presenting && galleryVideos.length > 0;
    const presentationLayout = showFilmstrip ? "filmstrip"
        : presenting ? (waitingForPeers ? "waiting" : "full") : undefined;
    const cameras = galleryVideos.filter(({ sharingScreen: peerSharing }) => !peerSharing);
    const cameraCount = cameras.length;
    const twoColumnRemainder = cameraCount % 2;
    const threeColumnRemainder = cameraCount % 3;
    const twoColumnRowStart = cameras[cameraCount - twoColumnRemainder]?.socketId;
    const threeColumnRowStart = cameras[cameraCount - threeColumnRemainder]?.socketId;

    useEffect(() => {
        if (copyFeedback?.kind !== "copied") return;
        const timer = window.setTimeout(() => setCopyFeedback(null), copyConfirmationDuration);
        return () => window.clearTimeout(timer);
    }, [copyFeedback]);

    async function copyInvite() {
        try {
            await navigator.clipboard.writeText(invite);
            setCopyFeedback({ kind: "copied" });
        } catch {
            setCopyFeedback({ kind: "manual" });
        }
    }

    function cycleCorner() {
        setPreviewPosition(({ x, y }) => {
            const current = corners.findIndex((corner) => corner.x === Math.round(x) && corner.y === Math.round(y));
            return corners[(current + 1) % corners.length];
        });
    }

    function startDrag(event) {
        if (event.button !== 0 || drag.current) return;

        const bounds = workspace.current;
        const area = bounds.getBoundingClientRect();
        const tile = selfPreview.current.getBoundingClientRect();
        const padding = getComputedStyle(bounds);
        const left = parseFloat(padding.paddingLeft);
        const top = parseFloat(padding.paddingTop);
        drag.current = {
            id: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            tileX: tile.left - area.left,
            tileY: tile.top - area.top,
            left,
            top,
            right: Math.max(left, area.width - parseFloat(padding.paddingRight) - tile.width),
            bottom: Math.max(top, area.height - parseFloat(padding.paddingBottom) - tile.height),
            moved: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function movePreview(event) {
        const position = drag.current;
        if (position?.id !== event.pointerId) return;

        const dx = event.clientX - position.startX;
        const dy = event.clientY - position.startY;
        if (!position.moved && Math.hypot(dx, dy) < 3) return;

        position.moved = true;
        position.x = Math.max(position.left, Math.min(position.right, position.tileX + dx));
        position.y = Math.max(position.top, Math.min(position.bottom, position.tileY + dy));
        const tile = selfPreview.current;
        tile.dataset.dragging = "true";
        tile.style.setProperty("--drag-x", `${position.x - position.tileX}px`);
        tile.style.setProperty("--drag-y", `${position.y - position.tileY}px`);
    }

    function finishDrag(event) {
        const position = drag.current;
        if (position?.id !== event.pointerId) return;

        if (event.type === "pointerup") movePreview(event);
        drag.current = null;
        const tile = selfPreview.current;
        if (tile) {
            delete tile.dataset.dragging;
            tile.style.removeProperty("--drag-x");
            tile.style.removeProperty("--drag-y");
        }
        if (event.type !== "pointerup") return;

        if (!position.moved) {
            cycleCorner();
            return;
        }
        setPreviewPosition({
            x: (position.x - position.left) / (position.right - position.left || 1),
            y: (position.y - position.top) / (position.bottom - position.top || 1),
        });
    }

    function moveWithKeyboard(event) {
        const edges = {
            ArrowLeft: { x: 0 },
            ArrowRight: { x: 1 },
            ArrowUp: { y: 0 },
            ArrowDown: { y: 1 },
        };
        const edge = edges[event.key];
        if (!edge) return;
        event.preventDefault();
        setPreviewPosition((position) => ({ ...position, ...edge }));
    }

    function renderPeerVideo({ socketId, stream, displayName, cameraOn, sharingScreen: peerSharing }, featured = false) {
        return (
            <div
                key={socketId}
                className={featured ? `${styles.tile} ${styles.presentation}` : styles.tile}
                role={featured ? "group" : undefined}
                aria-label={featured ? "Shared screen" : undefined}
                data-sharing-screen={peerSharing}
                data-center-two={cameraCount > 1 && socketId === twoColumnRowStart}
                data-center-three={socketId === threeColumnRowStart ? threeColumnRemainder : undefined}
            >
                <video
                    ref={(node) => {
                        if (node && node.srcObject !== stream) node.srcObject = stream;
                    }}
                    autoPlay
                    playsInline
                />
                {!peerSharing && cameraOn === false ? (
                    <div className={`${styles.cameraPlaceholder} ${styles.peerCameraPlaceholder}`}>
                        <VideocamOffRounded titleAccess="Camera off" />
                        <span className={cameraStyles.gradientText}>{displayName || "Participant"}</span>
                    </div>
                ) : (
                    <span className={styles.tileLabel}>
                        {displayName || "Participant"}{peerSharing ? " · Screen" : ""}
                    </span>
                )}
            </div>
        );
    }

    const inviteButton = (
        <button type="button" className={styles.inviteButton} onClick={copyInvite}>
            <ContentCopyRounded /> Copy invite
        </button>
    );

    return (
        <main className={styles.stage} aria-labelledby="meeting-room-title">
            <header className={styles.header}>
                <div className={styles.heading}>
                    <p className={styles.roomCode}>Room <span>{roomCode}</span></p>
                    {admitted && (
                        <div className={styles.metadata}>
                            <span className={styles.connection} data-status={connectionStatus} role="status">
                                {statuses[connectionStatus]}
                            </span>
                            <MeetingParticipants displayName={displayName} videos={videos} />
                        </div>
                    )}
                </div>
                <h1 id="meeting-room-title" className={styles.roomTitle}>Room Info</h1>
                {!waitingForPeers && inviteButton}
            </header>

            {mediaError && <p className={styles.notice} role="alert">{mediaError}</p>}
            {connectionStatus === "media-failed" && (
                <div className={styles.notice} role="alert">
                    <span>Some participants’ audio or video may be unavailable.</span>
                    <button type="button" onClick={onRetry}>Retry connection</button>
                </div>
            )}
            <div className={styles.screenReaderOnly} role="status">
                {waitingList.length > 0 && `${waitingList.length} ${waitingList.length === 1 ? "request" : "requests"} to join`}
            </div>

            <div
                className={styles.workspace}
                ref={workspace}
                style={{ "--preview-x": previewPosition.x, "--preview-y": previewPosition.y }}
                data-presentation={presentationLayout}
            >
                {featuredShare && renderPeerVideo(featuredShare, true)}

                {presentationLayout !== "full" && (
                    <section
                        className={styles.gallery}
                        aria-label="Participant videos"
                        tabIndex={showFilmstrip ? 0 : undefined}
                        data-single-column={cameraCount <= 1}
                        data-wide-grid={cameraCount === 3 || cameraCount >= 5}
                    >
                        {waitingForPeers && (
                            <div className={styles.waiting}>
                                {connectionStatus === "pending" ? <HourglassTopRounded /> : <PeopleAltOutlined />}
                                {admitted ? (
                                    <><h2>Waiting for others to join</h2>{inviteButton}</>
                                ) : (
                                    <h2><span data-status={connectionStatus} role="status">{statuses[connectionStatus]}</span></h2>
                                )}
                                {joinError && <p role="alert">{joinError}</p>}
                                {["join-failed", "signaling-failed"].includes(connectionStatus) && (
                                    <button type="button" className={styles.inviteButton} onClick={onRetry}>Try again</button>
                                )}
                            </div>
                        )}

                        {galleryVideos.map((peer) => renderPeerVideo(peer))}
                    </section>
                )}

                {sharingScreen && (
                    <div className={`${styles.tile} ${styles.presentation}`} data-sharing-screen="true" role="group" aria-label="Your shared screen">
                        <video
                            ref={(node) => {
                                if (node && node.srcObject !== screenStream) node.srcObject = screenStream;
                            }}
                            autoPlay
                            muted
                            playsInline
                        />
                        <span className={styles.tileLabel}>Your screen</span>
                    </div>
                )}

                <div
                    className={`${styles.tile} ${styles.selfPreview}`}
                    ref={selfPreview}
                    data-sharing-screen="false"
                    role="group"
                    aria-label="Self preview"
                >
                    <video ref={localVideoRef} autoPlay muted playsInline hidden={!cameraVisible} />
                    {!cameraVisible && (
                        <div className={styles.cameraPlaceholder} role="status">
                            <VideocamOffRounded />
                            <span className={cameraStatus === "Starting camera…" ? undefined : cameraStyles.gradientText}>
                                {cameraStatus}
                            </span>
                        </div>
                    )}
                    <span className={styles.tileLabel}>You</span>
                    <button
                        type="button"
                        className={styles.movePreview}
                        aria-label="Move self preview"
                        title="Drag anywhere or use the arrow keys"
                        onPointerDown={startDrag}
                        onPointerMove={movePreview}
                        onPointerUp={finishDrag}
                        onPointerCancel={finishDrag}
                        onLostPointerCapture={finishDrag}
                        onKeyDown={moveWithKeyboard}
                        onClick={(event) => {
                            if (event.detail === 0) cycleCorner();
                        }}
                    >
                        <OpenWithRounded />
                    </button>
                </div>
                {waitingList.length > 0 && (
                    <section className={styles.admission} aria-labelledby="join-requests-title">
                        <header className={styles.admissionHeader}>
                            <span className={styles.admissionIcon}><PersonAddAlt1Rounded /></span>
                            <h2 id="join-requests-title">Requests to join</h2>
                            <span className={styles.requestCount} aria-label={`${waitingList.length} waiting`}>{waitingList.length}</span>
                        </header>
                        <ul className={styles.requestList}>
                            {waitingList.map(({ id, displayName: name }) => (
                                <li key={id}>
                                    <span className={styles.requestAvatar}><PersonOutlineRounded /></span>
                                    <span className={styles.requestName}>{name}</span>
                                    <div className={styles.requestActions}>
                                        <button type="button" aria-label={`Decline ${name}`} onClick={() => onAdmission(id, false)}>
                                            Decline
                                        </button>
                                        <button type="button" aria-label={`Admit ${name}`} onClick={() => onAdmission(id, true)}>
                                            Admit
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <div className={styles.copyAnnouncement} role="status">
                    {copyFeedback?.kind === "copied" && (
                        <div className={styles.copyToast}>
                            <CheckCircleRounded />
                            <span>Invite link copied.</span>
                        </div>
                    )}
                </div>
            </div>

            <Dialog
                open={copyFeedback?.kind === "manual"}
                onClose={() => setCopyFeedback(null)}
                aria-labelledby="manual-invite-title"
                fullWidth
                maxWidth="xs"
                slotProps={{ paper: { className: styles.copyDialog } }}
            >
                <DialogTitle id="manual-invite-title" className={styles.copyDialogTitle}>
                    <ContentCopyRounded /> Copy invite link
                    <button type="button" aria-label="Close invite dialog" onClick={() => setCopyFeedback(null)}>
                        <CloseRounded />
                    </button>
                </DialogTitle>
                <DialogContent className={styles.copyDialogContent}>
                    <label>
                        Select and copy the invite link.
                        <input readOnly autoFocus value={invite} onFocus={(event) => event.target.select()} />
                    </label>
                </DialogContent>
                <DialogActions>
                    <button type="button" className={styles.inviteButton} onClick={() => setCopyFeedback(null)}>Done</button>
                </DialogActions>
            </Dialog>
        </main>
    );
}
