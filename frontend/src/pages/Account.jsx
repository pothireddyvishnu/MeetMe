import { useContext, useEffect, useRef, useState } from "react";
import EditRounded from "@mui/icons-material/EditRounded";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import AccountHeader from "../components/AccountHeader";
import MeetingHistory from "../components/MeetingHistory";
import { AuthContext } from "../contexts/AuthContext";
import styles from "../styles/account.module.css";

export default function Account() {
    const { user, updateName } = useContext(AuthContext);
    const [draft, setDraft] = useState(null);
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const editButton = useRef(null);
    const returnFocus = useRef(false);

    useEffect(() => {
        if (draft === null && returnFocus.current) {
            returnFocus.current = false;
            editButton.current?.focus();
        }
    }, [draft]);

    function editName() {
        setNotice("");
        setError("");
        setDraft(user.name);
    }

    function closeEditor() {
        returnFocus.current = true;
        setDraft(null);
        setError("");
    }

    async function saveName(event) {
        event.preventDefault();
        if (saving || draft === null) return;

        const name = draft.trim();
        if (!name || name.length > 80) {
            setError("Enter a full name between 1 and 80 characters.");
            return;
        }
        if (name === user.name) return;

        setSaving(true);
        setError("");
        try {
            await updateName(name);
            closeEditor();
            setNotice("Name updated.");
        } catch (requestError) {
            setError(requestError.status ? requestError.message : "Couldn’t update your name. Try again.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className={styles.page}>
            <AccountHeader />
            <main className={styles.main} aria-labelledby="account-heading">
                <h1 id="account-heading">My account<span aria-hidden="true">.</span></h1>

                <section className={styles.profile} aria-labelledby="profile-heading">
                    <header className={styles.profileHeader}>
                        <span className={styles.profileIcon}><PersonOutlineRounded /></span>
                        <div>
                            <h2 id="profile-heading">Profile</h2>
                            <p>Other participants see your full name when you join a meeting.</p>
                        </div>
                    </header>
                    <dl className={styles.details}>
                        <div className={styles.field}>
                            <dt id="account-name-label">Full name</dt>
                            <dd>
                                {draft === null ? (
                                    <div className={styles.nameValue}>
                                        <span>{user.name}</span>
                                        <button ref={editButton} type="button" onClick={editName}>
                                            <EditRounded /> Edit name
                                        </button>
                                    </div>
                                ) : (
                                    <form className={styles.nameForm} onSubmit={saveName} noValidate>
                                        <input
                                            aria-labelledby="account-name-label"
                                            aria-describedby={error ? "account-name-error" : undefined}
                                            autoComplete="name"
                                            autoFocus
                                            maxLength={80}
                                            required
                                            value={draft}
                                            disabled={saving}
                                            onChange={(event) => {
                                                setDraft(event.target.value);
                                                setError("");
                                            }}
                                        />
                                        {error && <p id="account-name-error" className={styles.error} role="alert">{error}</p>}
                                        <div className={styles.nameActions}>
                                            <button type="submit" disabled={saving || draft.trim() === user.name}>
                                                {saving ? "Saving…" : "Save name"}
                                            </button>
                                            <button type="button" disabled={saving} onClick={closeEditor}>Cancel</button>
                                        </div>
                                    </form>
                                )}
                                {notice && <p className={styles.notice} role="status">{notice}</p>}
                            </dd>
                        </div>
                        <div className={styles.field}>
                            <dt>Username</dt>
                            <dd>{user.username}</dd>
                        </div>
                    </dl>
                </section>
                <MeetingHistory />
            </main>
        </div>
    );
}
