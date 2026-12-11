import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), ["MEETME_DEV_BACKEND", "REACT_APP_BACKEND_URL"]);
    const target = env.MEETME_DEV_BACKEND || env.REACT_APP_BACKEND_URL || "http://127.0.0.1:8000";
    return {
        plugins: [react()],
        server: {
            proxy: {
                "/api": { target },
                "/socket.io": { target, ws: true },
            },
        },
        test: {
            environment: "jsdom",
            setupFiles: ["./src/setupTests.js"],
            globals: true,
        },
    };
});
