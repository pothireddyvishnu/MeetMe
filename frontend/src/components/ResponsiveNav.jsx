import { useEffect, useId, useRef, useState } from "react";
import CloseRounded from "@mui/icons-material/CloseRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";

export default function ResponsiveNav({ children, label, styles }) {
    const navId = useId();
    const [menuOpen, setMenuOpen] = useState(false);
    const accountMenu = useRef(null);
    const menuToggle = useRef(null);

    useEffect(() => {
        if (!menuOpen) return;

        function closeOnOutsidePress(event) {
            if (!accountMenu.current?.contains(event.target)) {
                setMenuOpen(false);
            }
        }

        document.addEventListener("pointerdown", closeOnOutsidePress);
        return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
    }, [menuOpen]);

    return (
        <div
            className={styles.accountMenu}
            ref={accountMenu}
            onBlur={(event) => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                    setMenuOpen(false);
                }
            }}
            onKeyDown={(event) => {
                if (event.key === "Escape" && menuOpen) {
                    setMenuOpen(false);
                    menuToggle.current?.focus();
                }
            }}
        >
            <button
                type="button"
                className={styles.menuToggle}
                ref={menuToggle}
                aria-expanded={menuOpen}
                aria-controls={navId}
                onClick={() => setMenuOpen((open) => !open)}
            >
                {menuOpen ? <CloseRounded /> : <MenuRounded />} Menu
            </button>
            <nav
                id={navId}
                className={styles.navActions}
                data-open={menuOpen}
                aria-label={label}
            >
                {children}
            </nav>
        </div>
    );
}
