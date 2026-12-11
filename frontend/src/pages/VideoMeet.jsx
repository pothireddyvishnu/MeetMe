import React, { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@mui/material";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import styles from "../styles/videoComponent.module.css";
import CallEndIcon from "@mui/icons-material/CallEnd";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ChatIcon from "@mui/icons-material/Chat";
import { useNavigate } from "react-router-dom";
import useMeetingPeers from "../hooks/useMeetingPeers";
import { cameraConstraints } from "../utils/meetingVideo";
import { createShareAudio } from "../utils/shareAudio";
import MeetingChat from "../components/MeetingChat";
import MeetingStage from "../components/MeetingStage";
import MeetingLobby from "../components/MeetingLobby";

function stopStream(stream) {
    stream?.getTracks().forEach((track) => track.stop());
}

export default function VideoMeetComponent({ roomCode, account }) {
    const localVideoRef = useRef(null);
    const cameraStream = useRef(null);
    const displayStream = useRef(null);
    const screenRequest = useRef(false);
    const shareAudio = useRef(null);
    const seenMessages = useRef(new Set());
    const chatToggle = useRef(null);

    const previewRef = useRef(null);
    const [cameraChecking, setCameraChecking] = useState(true);
    const [permissionDenied, setPermissionDenied] = useState(false);
    const [cameraLive, setCameraLive] = useState(false);
    const [cameraError, setCameraError] = useState(false);
    const [cameraEnabled, setCameraEnabled] = useState(false);
    const [micEnabled, setMicEnabled] = useState(false);
    const [videoAvailable, setVideoAvailable] = useState(false);
    const [audioAvailable, setAudioAvailable] = useState(false);
    const [video, setVideo] = useState(false);
    const [audio, setAudio] = useState(false);
    const [screen, setScreen] = useState(false);
    let [showModal, setModal] = useState(false);
    let [screenAvailable, setScreenAvailable] = useState();
    let [messages, setMessages] = useState([]);
    let [message, setMessage] = useState("");
    let [newMessages, setNewMessages] = useState(0);
    let [askForUsername, setAskForUsername] = useState(true);
    const [username, setUsername] = useState(account ? (account.name.trim().slice(0, 80) || "Member") : "");
    const [mediaError, setMediaError] = useState("");

    let routeTo = useNavigate();

    const exitPath = account ? "/home" : "/";
    const mediaNotice = window.isSecureContext === false
        ? "Open MeetMe over HTTPS to use your camera and microphone. On this link, you can still join with both off."
        : permissionDenied
            ? "Camera or microphone access was blocked. Allow access in your browser’s site settings, then reload."
            : null;

    useEffect(() => {
        if (!askForUsername) return;

        let active = true;
        let previewStream;
        const devices = navigator.mediaDevices;
        setScreenAvailable(Boolean(devices?.getDisplayMedia));

        async function startCamera() {
            try {
                const stream = await devices.getUserMedia({ video: cameraConstraints });
                if (!active) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }
                previewStream = stream;
                previewRef.current.srcObject = stream;
                setVideoAvailable(true);
                setCameraEnabled(true);
            } catch (error) {
                if (active && error.name === "NotAllowedError") setPermissionDenied(true);
            } finally {
                if (active) setCameraChecking(false);
            }
        }

        async function checkMicrophone() {
            try {
                const stream = await devices.getUserMedia({ audio: true });
                stream.getTracks().forEach((track) => track.stop());
                if (active) {
                    setAudioAvailable(true);
                    setMicEnabled(true);
                }
            } catch (error) {
                if (active && error.name === "NotAllowedError") setPermissionDenied(true);
            }
        }

        if (devices?.getUserMedia) {
            startCamera();
            checkMicrophone();
        } else {
            setCameraChecking(false);
        }

        return () => {
            active = false;
            previewStream?.getTracks().forEach((track) => track.stop());
        };
    }, [askForUsername]);

    function togglePreviewCamera() {
        const enabled = !cameraEnabled;
        previewRef.current?.srcObject?.getVideoTracks().forEach((track) => {
            track.enabled = enabled;
        });
        setCameraEnabled(enabled);
    }

    const addMessage = useCallback(({ id, text, sender }, fromSelf) => {
        const seen = seenMessages.current;
        if (seen.has(id)) return;
        seen.add(id);
        if (seen.size > 500) seen.delete(seen.values().next().value);
        setMessages((previous) => [...previous.slice(-299), { id, sender, data: text, fromSelf }]);
        if (!fromSelf) setNewMessages((previous) => previous + 1);
    }, []);
    const {
        videos, connectionStatus, joinError, admitted, waitingList, connect, retry,
        setOutgoingStream, sendMessage, decideAdmission,
    } = useMeetingPeers(roomCode, username, addMessage);

    const updateOutgoing = useCallback(() => {
        const capture = displayStream.current;
        const camera = cameraStream.current;
        if (!capture) {
            setOutgoingStream(camera);
            return;
        }

        const videoTrack = capture.getVideoTracks()[0];
        const microphoneTrack = camera?.getAudioTracks()[0];
        const activeMic = microphoneTrack?.enabled ? microphoneTrack : null;
        const mixer = shareAudio.current;
        mixer?.setMicrophone(activeMic);
        const outgoingAudio = mixer?.track ?? activeMic ?? capture.getAudioTracks()[0];
        setOutgoingStream(new MediaStream([videoTrack, outgoingAudio].filter(Boolean)), true);
    }, [setOutgoingStream]);

    useEffect(() => {
        if (askForUsername) return;
        connect();
    }, [askForUsername, connect]);

    useEffect(() => {
        if (askForUsername) return;
        let active = true;

        async function updateCameraAndMic() {
            const useCamera = video && videoAvailable;
            const useMicrophone = audio && audioAvailable;
            const existing = cameraStream.current;
            const existingVideo = existing?.getVideoTracks()[0];
            const existingAudio = existing?.getAudioTracks()[0];

            if (!useCamera && !useMicrophone) {
                stopStream(existing);
                cameraStream.current = null;
                localVideoRef.current.srcObject = null;
                updateOutgoing();
                setCameraLive(false);
                return;
            }

            // Reuse live tracks when muting or unmuting an already captured device.
            if (existing && (!useCamera || existingVideo?.readyState === "live")
                && (!useMicrophone || existingAudio?.readyState === "live")) {
                if (existingVideo) existingVideo.enabled = useCamera;
                if (existingAudio) existingAudio.enabled = useMicrophone;
                localVideoRef.current.srcObject = existing;
                updateOutgoing();
                setCameraLive(useCamera);
                return;
            }

            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: useCamera ? cameraConstraints : false,
                    audio: useMicrophone,
                });
                if (!active || !localVideoRef.current) {
                    stopStream(stream);
                    return;
                }
                stopStream(cameraStream.current);
                cameraStream.current = stream;
                localVideoRef.current.srcObject = stream;
                updateOutgoing();
                const track = stream.getVideoTracks()[0];
                setCameraLive(Boolean(track));
                if (track) {
                    track.onended = () => {
                        setCameraLive(false);
                        setVideo(false);
                    };
                }
            } catch (error) {
                if (!active) return;
                if (useCamera) {
                    setCameraError(true);
                    setCameraLive(false);
                    setVideo(false);
                }
                if (useMicrophone && existingAudio?.readyState !== "live") {
                    setAudio(false);
                    setMediaError("Couldn’t start the microphone. Check your device and try again.");
                }
                console.warn("Could not start meeting media", error);
            }
        }

        updateCameraAndMic();
        return () => {
            active = false;
        };
    }, [askForUsername, audio, audioAvailable, updateOutgoing, video, videoAvailable]);

    useEffect(() => () => {
        stopStream(cameraStream.current);
        stopStream(displayStream.current);
        shareAudio.current?.stop();
    }, []);

    function joinMeeting(event) {
        event.preventDefault();
        if (!username.trim()) return;

        setUsername(username.trim());
        setVideo(cameraEnabled);
        setAudio(micEnabled);
        setAskForUsername(false);
    }

    let handleVideo = () => {
        setCameraError(false);
        setMediaError("");
        setCameraLive(false);
        localVideoRef.current?.srcObject?.getVideoTracks().forEach((track) => {
            track.enabled = false;
        });
        setVideo((enabled) => !enabled);
    };

    function handleAudio() {
        const next = !audio;
        setMediaError("");
        cameraStream.current?.getAudioTracks().forEach((track) => { track.enabled = next; });
        updateOutgoing();
        setAudio(next);
    }

    function stopSharing() {
        stopStream(displayStream.current);
        displayStream.current = null;
        shareAudio.current?.stop();
        shareAudio.current = null;
        updateOutgoing();
        setScreen(false);
    }

    async function handleScreen() {
        if (screen) {
            stopSharing();
            return;
        }

        if (!navigator.mediaDevices?.getDisplayMedia || screenRequest.current) return;
        screenRequest.current = true;
        setMediaError("");
        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
            if (!localVideoRef.current) {
                stopStream(stream);
                return;
            }
            displayStream.current = stream;
            const sharedAudio = stream.getAudioTracks()[0];
            if (sharedAudio) {
                try {
                    shareAudio.current = createShareAudio(sharedAudio);
                    await shareAudio.current.start();
                } catch {
                    shareAudio.current?.stop();
                    shareAudio.current = null;
                    sharedAudio.stop();
                    stream.removeTrack(sharedAudio);
                    setMediaError("Screen audio is unavailable. Your microphone is still available.");
                }
            }
            if (displayStream.current !== stream || !localVideoRef.current) return;
            const track = stream.getVideoTracks()[0];
            if (track) track.onended = stopSharing;
            updateOutgoing();
            setScreen(true);
        } catch (error) {
            if (error.name !== "NotAllowedError") setMediaError("Couldn’t share the screen. Check your browser and try again.");
        } finally {
            screenRequest.current = false;
        }
    }

    async function handleSendMessage(text) {
        const error = await sendMessage(text);
        if (!error) setMessage((previous) => previous.trim() === text ? "" : previous);
        return error;
    }

    function closeChat() {
        setNewMessages(0);
        setModal(false);
        chatToggle.current?.focus();
    }

    function handleEndCall() {
        routeTo(exitPath, { replace: true });
    }

    return (
        <div>
            {askForUsername === true ? (
                <MeetingLobby
                    roomCode={roomCode}
                    exitPath={exitPath}
                    previewRef={previewRef}
                    mediaNotice={mediaNotice}
                    camera={{
                        checking: cameraChecking,
                        enabled: cameraEnabled,
                        available: videoAvailable,
                        toggle: togglePreviewCamera,
                    }}
                    microphone={{
                        enabled: micEnabled,
                        available: audioAvailable,
                        toggle: () => setMicEnabled((enabled) => !enabled),
                    }}
                    name={username}
                    accountName={Boolean(account)}
                    onNameChange={setUsername}
                    onJoin={joinMeeting}
                />
            ) : (
                <div className={styles.meetingRoot} data-chat-open={showModal}>
                    <MeetingStage
                        roomCode={roomCode}
                        displayName={username}
                        videos={videos}
                        connectionStatus={connectionStatus}
                        admitted={admitted}
                        joinError={joinError}
                        mediaError={mediaError}
                        waitingList={waitingList}
                        onAdmission={decideAdmission}
                        onRetry={retry}
                        localVideoRef={localVideoRef}
                        sharingScreen={screen}
                        screenStream={screen ? displayStream.current : null}
                        cameraVisible={video && cameraLive}
                        cameraStatus={cameraError || !videoAvailable
                            ? "Camera unavailable"
                            : video ? "Starting camera…" : "Camera off"}
                    />

                    {showModal && (
                        <MeetingChat
                            messages={messages}
                            draft={message}
                            onDraftChange={setMessage}
                            onSend={handleSendMessage}
                            onClose={closeChat}
                        />
                    )}

                    <div className={styles.controlsBar} role="group" aria-label="Meeting controls">
                        <button
                            type="button"
                            className={styles.controlBtn}
                            onClick={handleVideo}
                            aria-label={screen ? "Preview camera" : "Camera"}
                            aria-pressed={video && cameraLive}
                            disabled={!videoAvailable}
                        >
                            {video ? <VideocamIcon /> : <VideocamOffIcon />}
                            <span>{video ? "Camera" : "Camera off"}</span>
                        </button>

                        <button
                            type="button"
                            className={styles.controlBtn}
                            onClick={handleAudio}
                            aria-label="Microphone"
                            aria-pressed={audio}
                            disabled={!audioAvailable}
                        >
                            {audio ? <MicIcon /> : <MicOffIcon />}
                            <span>{audio ? "Mic" : "Mic off"}</span>
                        </button>

                        {screenAvailable && (
                            <button
                                type="button"
                                className={styles.controlBtn}
                                onClick={handleScreen}
                                disabled={!admitted && !screen}
                                aria-label={screen ? "Stop sharing screen" : "Share screen"}
                                aria-pressed={screen}
                            >
                                {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
                                <span>{screen ? "Sharing" : "Share"}</span>
                            </button>
                        )}

                        <button
                            type="button"
                            className={styles.controlBtn}
                            ref={chatToggle}
                            onClick={() => {
                                setNewMessages(0);
                                setModal((open) => !open);
                            }}
                            aria-label={showModal ? "Close chat" : "Open chat"}
                            disabled={!admitted && !showModal}
                            aria-expanded={showModal}
                            aria-controls={showModal ? "meeting-chat" : undefined}
                        >
                            <Badge badgeContent={showModal ? 0 : newMessages} color="secondary">
                                <ChatIcon />
                            </Badge>
                            <span>Chat</span>
                        </button>

                        <button
                            type="button"
                            className={`${styles.controlBtn} ${styles.endCall}`}
                            onClick={handleEndCall}
                            aria-label="Leave call"
                        >
                            <CallEndIcon />
                            <span>Leave</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
