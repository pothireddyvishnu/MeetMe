import { useContext, useState } from "react";
import React from "react";
import { Link, useNavigate } from "react-router-dom";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import AccountHeader from "../components/AccountHeader";
import { AuthContext } from "../contexts/AuthContext";
import { newMeetingPath } from "../utils/meetingRoutes";
import styles from "../styles/landing.module.css";

export default function LandingPage() {
    const navigate = useNavigate();
    const { user, sessionStatus } = useContext(AuthContext);
    const isSignedIn = Boolean(user);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState("");

    async function joinAsGuest() {
        setError("");
        setCreating(true);
        try {
            navigate(await newMeetingPath());
        } catch (requestError) {
            setError(requestError.status ? requestError.message : "Could not start the meeting. Please try again.");
            setCreating(false);
        }
    }
    const creatingDisabled = creating || sessionStatus === "loading";

    return (
        <div className={styles.page}>
            <AccountHeader isSignedIn={isSignedIn} onJoinAsGuest={joinAsGuest} creatingDisabled={creatingDisabled} />

            <main className={styles.hero}>
                <section className={styles.intro} aria-labelledby="landing-heading">
                    <h1 id="landing-heading">
                        Meet anyone, <span>instantly.</span>
                    </h1>
                    <p>
                        Start a video call, share the room link, and meet face to face in your browser.
                    </p>
                    <div className={styles.actions}>
                        <Link to={isSignedIn ? "/home" : "/auth"} className={styles.primary}>
                            {isSignedIn ? "Go to Home" : "Get Started"} <ArrowForwardRounded />
                        </Link>
                        <button type="button" onClick={joinAsGuest} className={styles.secondary} disabled={creatingDisabled}>
                            Join as Guest
                        </button>
                    </div>
                    {error && <p role="alert">{error}</p>}
                </section>

                <div className={styles.photoFrame}>
                    {/* Annushka Ahuja, Pexels: https://www.pexels.com/photo/8055484/ */}
                    <img
                        src="/meetme-video-call.jpg"
                        alt="A woman talking with someone on a laptop video call"
                        width="1400"
                        height="933"
                        fetchPriority="high"
                    />
                </div>
            </main>
        </div>
    );
}
