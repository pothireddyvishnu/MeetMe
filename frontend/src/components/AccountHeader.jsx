import { useContext, useState } from "react";
import { AuthContext } from "../contexts/AuthContext";
import { Link, NavLink } from "react-router-dom";
import HomeRounded from "@mui/icons-material/HomeRounded";
import LoginRounded from "@mui/icons-material/LoginRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import PersonAddRounded from "@mui/icons-material/PersonAddRounded";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import VideocamRounded from "@mui/icons-material/VideocamRounded";
import BrandLink from "./BrandLink";
import ResponsiveNav from "./ResponsiveNav";
import ThemeToggle from "./ThemeToggle";
import styles from "../styles/accountHeader.module.css";

export default function AccountHeader({ isSignedIn = true, onJoinAsGuest, creatingDisabled }) {
    const { logout } = useContext(AuthContext);
    const [logoutError, setLogoutError] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    async function logOut() {
        setLogoutError(false);
        setLoggingOut(true);
        try {
            await logout();
        } catch {
            setLogoutError(true);
            setLoggingOut(false);
        }
    }

    return (
        <header className={styles.header}>
            <div className={styles.navBar}>
                <BrandLink className={styles.brand} label="MeetMe landing page" />
                <div className={styles.headerActions}>
                    <ThemeToggle />
                    <ResponsiveNav label="Account" styles={styles}>
                        {isSignedIn ? (
                            <>
                                <NavLink end to="/home" className={styles.navLink}>
                                    <HomeRounded /> Home
                                </NavLink>
                                <NavLink end to="/account" className={styles.navLink}>
                                    <PersonOutlineRounded /> My account
                                </NavLink>
                                <button type="button" className={styles.logout} onClick={logOut} disabled={loggingOut}>
                                    <LogoutRounded /> Log out
                                </button>
                            </>
                        ) : (
                            <>
                                <button type="button" className={styles.guest} onClick={onJoinAsGuest} disabled={creatingDisabled}>
                                    <VideocamRounded /> Join as Guest
                                </button>
                                <Link to="/auth" className={styles.navLink}>
                                    <LoginRounded /> Sign in
                                </Link>
                                <Link to="/auth" state={{ register: true }} className={styles.register}>
                                    <PersonAddRounded /> Register
                                </Link>
                            </>
                        )}
                    </ResponsiveNav>
                </div>
            </div>
            {logoutError && <p role="alert">Couldn’t log out. Try again.</p>}
        </header>
    );
}
