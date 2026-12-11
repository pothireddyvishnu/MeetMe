import { useContext } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";

export default function RequireAuth() {
    const { user } = useContext(AuthContext);
    const { pathname, hash } = useLocation();

    if (!user) {
        return <Navigate to="/auth" replace state={{ returnTo: pathname + hash }} />;
    }

    return <Outlet />;
}
