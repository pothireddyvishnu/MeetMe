import { useContext, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import BrandLink from "../components/BrandLink";
import VisibilityRounded from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRounded from "@mui/icons-material/VisibilityOffRounded";
import ThemeToggle from "../components/ThemeToggle";
import { AuthContext } from "../contexts/AuthContext";
import styles from "../styles/authentication.module.css";

export default function Authenticate() {
    const { state } = useLocation();
    const { handleRegister, handleLogin } = useContext(AuthContext);
    const [registering, setRegistering] = useState(Boolean(state?.register));
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [name, setName] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(
        state?.sessionExpired ? "Your session expired. Please sign in again." : ""
    );
    const [message, setMessage] = useState("");

    function switchForm(nextRegistering) {
        if (nextRegistering === registering) return;

        setRegistering(nextRegistering);
        setName("");
        setUsername("");
        setPassword("");
        setShowPassword(false);
        setError("");
        setMessage("");
    }

    async function handleAuth(event) {
        event.preventDefault();
        if (submitting) return;

        setError("");
        setMessage("");
        if (!username.trim() || !password.trim() || (registering && !name.trim())) {
            setError("Fill in all fields to continue.");
            return;
        }

        setSubmitting(true);
        try {
            if (!registering) {
                await handleLogin(username, password);
                return;
            }

            const result = await handleRegister(name, username, password);
            if (!result) {
                setError("Couldn’t create your account. Please try again.");
                return;
            }
            setRegistering(false);
            setName("");
            setPassword("");
            setShowPassword(false);
            setMessage("Account created. Sign in to continue.");
        } catch (requestError) {
            setError((requestError.status && requestError.message) || "Couldn’t connect. Please try again.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <div className={styles.headerInner}>
                    <BrandLink className={styles.brand} />
                    <div className={styles.headerActions}>
                        <ThemeToggle />
                        <Link to="/" className={styles.back} aria-label="Back to MeetMe">
                            <ArrowBackRounded /> Back
                        </Link>
                    </div>
                </div>
            </header>

            <main className={styles.main}>
                <section className={styles.card} aria-labelledby="auth-heading">
                    <div className={styles.toggle} role="group" aria-label="Account action">
                        <button type="button" aria-pressed={!registering} disabled={submitting} onClick={() => switchForm(false)}>
                            Sign in
                        </button>
                        <button type="button" aria-pressed={registering} disabled={submitting} onClick={() => switchForm(true)}>
                            Register
                        </button>
                    </div>

                    <h1 id="auth-heading">{registering ? "Create your account" : "Welcome back"}</h1>
                    <p className={styles.subtitle}>
                        {registering
                            ? "Create a MeetMe account to start rooms and keep your meeting history."
                            : "Sign in to start a meeting or rejoin a room from your history."}
                    </p>

                    {error && <p className={styles.error} role="alert">{error}</p>}
                    {message && <p className={styles.message} role="status">{message}</p>}

                    <form className={styles.form} onSubmit={handleAuth}>
                        {registering && (
                            <label>
                                Full name
                                <input name="name" autoComplete="name" required value={name}
                                    onChange={(event) => setName(event.target.value)} />
                            </label>
                        )}
                        <label>
                            Username
                            <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
                                required value={username} onChange={(event) => setUsername(event.target.value)} />
                        </label>
                        <div className={styles.passwordField}>
                            <label htmlFor="auth-password">Password</label>
                            <div className={styles.passwordInput}>
                                <input id="auth-password" name="password" type={showPassword ? "text" : "password"}
                                    autoComplete={registering ? "new-password" : "current-password"}
                                    required value={password} onChange={(event) => setPassword(event.target.value)} />
                                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"}
                                    onClick={() => setShowPassword((visible) => !visible)}>
                                    {showPassword ? <VisibilityOffRounded /> : <VisibilityRounded />}
                                </button>
                            </div>
                        </div>
                        <button type="submit" className={styles.submit} disabled={submitting}>
                            {submitting
                                ? (registering ? "Creating account…" : "Signing in…")
                                : (registering ? "Create account" : "Sign in")}
                            <ArrowForwardRounded />
                        </button>
                    </form>
                </section>
            </main>
        </div>
    );
}
