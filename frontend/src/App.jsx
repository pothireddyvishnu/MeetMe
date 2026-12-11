import { useContext } from "react";
import {
    BrowserRouter as Router, Link, Navigate, Outlet, Route, Routes, useLocation, useParams,
} from "react-router-dom";
import LandingPage from "./pages/landing";
import Authentication from "./pages/authentication";
import HomeComponent from "./pages/Home";
import { AuthContext, AuthProvider } from "./contexts/AuthContext";
import { ColorModeProvider } from "./contexts/ColorModeContext";
import VideoMeetComponent from "./pages/VideoMeet";
import Account from "./pages/Account";
import RequireAuth from "./utils/RequireAuth";
import { isMeetingCode, meetingPath } from "./utils/meetingRoutes";

const accountHistoryPath = "/account#meeting-history";

function NotFound() {
    return (
        <main className="notFound">
            <h1>Page not found</h1>
            <p>Check the address or return to MeetMe.</p>
            <Link to="/">Back to MeetMe</Link>
        </main>
    );
}

function MeetingRoute() {
    const { roomCode } = useParams();
    const { user } = useContext(AuthContext);
    return isMeetingCode(roomCode)
        ? <VideoMeetComponent key={roomCode} roomCode={roomCode} account={user} />
        : <NotFound />;
}

function LegacyMeetingRoute() {
    const { roomCode } = useParams();
    return isMeetingCode(roomCode) ? <Navigate to={meetingPath(roomCode)} replace /> : <NotFound />;
}

function AuthRoute() {
    const { user } = useContext(AuthContext);
    const { state } = useLocation();
    const destination = ["/account", accountHistoryPath].includes(state?.returnTo) ? state.returnTo : "/home";
    return user ? <Navigate to={destination} replace /> : <Authentication />;
}

function SessionGate() {
    const { sessionStatus, retrySession } = useContext(AuthContext);
    if (sessionStatus === "ready") return <Outlet />;
    return (
        <main className="notFound">
            {sessionStatus === "loading" ? <p role="status">Connecting to MeetMe…</p> : (
                <>
                    <h1>Couldn’t reach MeetMe</h1>
                    <button type="button" onClick={retrySession}>Try again</button>
                    <Link to="/">Back to MeetMe</Link>
                </>
            )}
        </main>
    );
}

export default function App() {
    return (
        <ColorModeProvider>
            <div className="App">
                <Router>
                    <AuthProvider>
                        <Routes>
                            <Route path="/" element={<LandingPage />} />
                            <Route path="/history" element={<Navigate to={accountHistoryPath} replace />} />
                            <Route element={<SessionGate />}>
                                <Route path="/auth" element={<AuthRoute />} />
                                <Route element={<RequireAuth />}>
                                    <Route path="/home" element={<HomeComponent />} />
                                    <Route path="/account" element={<Account />} />
                                </Route>
                                <Route path="/room/:roomCode" element={<MeetingRoute />} />
                            </Route>
                            <Route path="/:roomCode" element={<LegacyMeetingRoute />} />
                            <Route path="*" element={<NotFound />} />
                        </Routes>
                    </AuthProvider>
                </Router>
            </div>
        </ColorModeProvider>
    );
}
