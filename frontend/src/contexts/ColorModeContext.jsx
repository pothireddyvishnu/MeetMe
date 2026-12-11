import { createContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createTheme, ThemeProvider } from "@mui/material/styles";

export const ColorModeContext = createContext(null);

const storageKey = "meetme-color-mode";
const systemQuery = "(prefers-color-scheme: dark)";

function getSavedMode() {
    try {
        const saved = localStorage.getItem(storageKey);
        return saved === "light" || saved === "dark" ? saved : null;
    } catch {
        return null;
    }
}

export function ColorModeProvider({ children }) {
    const [preference, setPreference] = useState(getSavedMode);
    const [systemDark, setSystemDark] = useState(() => window.matchMedia?.(systemQuery).matches ?? false);
    const mode = preference ?? (systemDark ? "dark" : "light");
    const muiTheme = useMemo(() => createTheme({ palette: { mode } }), [mode]);

    useEffect(() => {
        const media = window.matchMedia?.(systemQuery);
        if (!media) return;

        function syncSystem() {
            setSystemDark(media.matches);
        }

        media.addEventListener("change", syncSystem);
        syncSystem();
        return () => media.removeEventListener("change", syncSystem);
    }, []);

    useLayoutEffect(() => {
        const root = document.documentElement;
        root.dataset.theme = mode;
        const canvas = getComputedStyle(root).getPropertyValue("--canvas").trim();
        if (canvas) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", canvas);
    }, [mode]);

    function toggleMode() {
        const next = mode === "dark" ? "light" : "dark";
        setPreference(next);
        try {
            localStorage.setItem(storageKey, next);
        } catch {
            // The theme still applies for this visit when storage is unavailable.
        }
    }

    return (
        <ColorModeContext.Provider value={{ mode, toggleMode }}>
            <ThemeProvider theme={muiTheme}>{children}</ThemeProvider>
        </ColorModeContext.Provider>
    );
}
