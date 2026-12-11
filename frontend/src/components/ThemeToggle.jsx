import { useContext } from "react";
import DarkModeRounded from "@mui/icons-material/DarkModeRounded";
import LightModeRounded from "@mui/icons-material/LightModeRounded";
import { ColorModeContext } from "../contexts/ColorModeContext";
import styles from "../styles/themeToggle.module.css";

export default function ThemeToggle() {
    const { mode, toggleMode } = useContext(ColorModeContext);
    const dark = mode === "dark";
    const label = dark ? "Switch to light mode" : "Switch to dark mode";

    return (
        <button type="button" className={styles.toggle} onClick={toggleMode} aria-label={label} title={label}>
            {dark ? <LightModeRounded /> : <DarkModeRounded />}
        </button>
    );
}
