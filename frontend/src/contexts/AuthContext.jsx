import { createContext, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../utils/api";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [sessionStatus, setSessionStatus] = useState("loading");
    const [sessionCheck, setSessionCheck] = useState(0);
    const navigate = useNavigate();

    useEffect(() => {
        // Sessions from older releases were stored in the browser. The server now uses cookie sessions.
        try { localStorage.removeItem("token"); } catch {}
        let active = true;
        const controller = new AbortController();
        apiRequest("/users/session", { signal: controller.signal })
            .then((data) => {
                if (!active) return;
                setUser(data.user);
                setSessionStatus("ready");
            })
            .catch(() => { if (active) setSessionStatus("offline"); });
        return () => {
            active = false;
            controller.abort();
        };
    }, [sessionCheck]);

    function retrySession() {
        setSessionStatus("loading");
        setSessionCheck((previous) => previous + 1);
    }

    function handleRegister(name, username, password) {
        return apiRequest("/users/register", { method: "POST", body: { name, username, password } });
    }

    async function handleLogin(username, password) {
        const data = await apiRequest("/users/login", { method: "POST", body: { username, password } });
        setUser(data.user);
    }

    async function updateName(name) {
        const username = user?.username;
        try {
            const data = await apiRequest("/users/profile", { method: "PATCH", body: { name } });
            setUser((current) => current?.username === username ? data.user : current);
        } catch (error) {
            if (error.status === 401) setUser((current) => current?.username === username ? null : current);
            throw error;
        }
    }

    async function logout() {
        await apiRequest("/users/logout", { method: "POST" });
        setUser(null);
        navigate("/auth", { replace: true });
    }

    const getHistoryOfUser = useCallback(async () => {
        try {
            return await apiRequest("/users/get_all_activity");
        } catch (error) {
            if (error.status === 401) setUser(null);
            throw error;
        }
    }, []);

    return (
        <AuthContext.Provider value={{ user, sessionStatus, retrySession, handleRegister, handleLogin, updateName, logout, getHistoryOfUser }}>
            {children}
        </AuthContext.Provider>
    );
}
