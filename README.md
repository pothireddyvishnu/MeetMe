# MeetMe

[Open the live MeetMe app](https://meetme-5lkb.onrender.com/)

MeetMe is a full-stack web app for video meetings. Start a room, share an invite, and approve guests as they arrive. Sign in to manage your profile and revisit past meetings.

## Features

- **Start or join a meeting.** Create a room from Home or join as a guest using an invite link. Hosts can admit or decline requests.
- **Call, present, and chat.** Toggle your camera or microphone, share your screen, and exchange messages during a call.
- **Manage your account.** Register, sign in, and edit the full name other participants see in meetings.
- **Review meeting history.** View room IDs, dates, and recorded host names in **My account**. Select **Rejoin** to open a previous room.

## Tech stack

| Area                    | Technology                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| Frontend                | React, React Router, Vite, Material UI, Emotion, CSS Modules                                 |
| Backend                 | Node.js, Express, Helmet, dotenv                                                             |
| Database                | MongoDB, Mongoose                                                                            |
| Authentication          | bcrypt password hashing and server-side sessions with HttpOnly cookies                       |
| Real-time communication | Socket.IO for room events, chat, and signaling. WebRTC for audio, video, and screen sharing. |
| Media connectivity      | STUN for direct connections and optional TURN relays                                         |
| Testing                 | Vitest, React Testing Library, jsdom                                                         |
| Hosting                 | Render Static Site for the frontend and Render Node Web Service for the backend              |

## Run locally

1. Install Node.js and npm. The project supports Node.js 22.12 or later in the 22.x line, or Node.js 24 and later. Start a local MongoDB server or use MongoDB Atlas.
2. Clone the repository and install dependencies.

    ```bash
    git clone https://github.com/pothireddyvishnu/MeetMe.git
    cd MeetMe
    npm ci --prefix backend
    npm ci --prefix frontend
    ```

3. Set `MONGO_URI` in `backend/.env`. This example connects to a local MongoDB server.

    ```dotenv
    MONGO_URI=mongodb://127.0.0.1:27017/meetme
    ```

    Use your Atlas connection string if you use Atlas. Keep `backend/.env` out of Git.

4. Start the backend from the repository root.

    ```bash
    npm run dev --prefix backend
    ```

5. Start the frontend in a second terminal from the repository root, then open the app. [Local MeetMe app](http://localhost:3000)

    ```bash
    npm start --prefix frontend
    ```

Vite forwards API and Socket.IO requests to port 8000. If your backend runs at a different address, set `REACT_APP_BACKEND_URL` in `frontend/.env`. `MEETME_DEV_BACKEND`, when set, takes precedence. To check the backend, open its health endpoint and look for `{"status":"ok"}`. [Local health check](http://localhost:8000/api/health)

## Project structure

| Folder             | What belongs there                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------- |
| `backend/src/`     | Express startup, account and room controllers, routes, MongoDB models, and security helpers |
| `frontend/public/` | Logo images, illustrations, browser metadata, and the startup theme script                  |
| `frontend/src/`    | React pages, shared components, state, media hooks, styles, utilities, and tests            |

<details>
<summary>Full folder tree</summary>

```text
MeetMe/
├── .gitignore
├── README.md
├── backend/
│   ├── package-lock.json
│   ├── package.json
│   └── src/
│       ├── app.js
│       ├── controllers/
│       │   ├── rooms.js
│       │   ├── socketManager.js
│       │   └── user.controller.js
│       ├── models/
│       │   ├── meeting.model.js
│       │   ├── room.model.js
│       │   ├── session.model.js
│       │   └── user.model.js
│       ├── routes/
│       │   └── users.routes.js
│       └── security/
│           ├── request.js
│           └── session.js
└── frontend/
    ├── .gitignore
    ├── index.html
    ├── package-lock.json
    ├── package.json
    ├── README.md
    ├── vite.config.js
    ├── public/
    │   ├── logo3.png
    │   ├── manifest.json
    │   ├── meetme-logo-192.png
    │   ├── meetme-logo-512.png
    │   ├── meetme-video-call.jpg
    │   ├── robots.txt
    │   └── theme.js
    └── src/
        ├── App.jsx
        ├── App.test.jsx
        ├── index.css
        ├── index.jsx
        ├── setupTests.js
        ├── components/
        │   ├── AccountHeader.jsx
        │   ├── BrandLink.jsx
        │   ├── MeetingChat.jsx
        │   ├── MeetingHistory.jsx
        │   ├── MeetingLobby.jsx
        │   ├── MeetingParticipants.jsx
        │   ├── MeetingStage.jsx
        │   ├── MeetingStage.test.jsx
        │   ├── ResponsiveNav.jsx
        │   └── ThemeToggle.jsx
        ├── contexts/
        │   ├── AuthContext.jsx
        │   └── ColorModeContext.jsx
        ├── hooks/
        │   └── useMeetingPeers.js
        ├── pages/
        │   ├── Account.jsx
        │   ├── authentication.jsx
        │   ├── Home.jsx
        │   ├── landing.jsx
        │   └── VideoMeet.jsx
        ├── styles/
        │   ├── account.module.css
        │   ├── accountHeader.module.css
        │   ├── authentication.module.css
        │   ├── cameraStatus.module.css
        │   ├── history.module.css
        │   ├── home.module.css
        │   ├── landing.module.css
        │   ├── meetingChat.module.css
        │   ├── meetingLobby.module.css
        │   ├── meetingStage.module.css
        │   ├── themeToggle.module.css
        │   └── videoComponent.module.css
        └── utils/
            ├── api.js
            ├── meetingRoutes.js
            ├── meetingVideo.js
            ├── RequireAuth.jsx
            └── shareAudio.js
```

</details>

<details>
<summary>What each file does</summary>

**Project root**

| File         | Purpose                                                               |
| ------------ | --------------------------------------------------------------------- |
| `.gitignore` | Keeps environment files, dependencies, and macOS metadata out of Git. |
| `README.md`  | Project overview, local setup, deployment, and manual checks.         |

**backend/**

| File                | Purpose                                                      |
| ------------------- | ------------------------------------------------------------ |
| `package.json`      | Backend runtime requirements, npm scripts, and dependencies. |
| `package-lock.json` | Pins backend dependencies for reproducible npm installs.     |

**backend/src/**

| File     | Purpose                                                                                        |
| -------- | ---------------------------------------------------------------------------------------------- |
| `app.js` | Starts Express and Socket.IO, connects to MongoDB, and serves the API and production frontend. |

**backend/src/controllers/**

| File                 | Purpose                                                                                             |
| -------------------- | --------------------------------------------------------------------------------------------------- |
| `rooms.js`           | Creates rooms, resolves legacy room codes and ownership, and generates TURN credentials.            |
| `socketManager.js`   | Handles admission, participant events, WebRTC signaling, chat, and meeting history when users join. |
| `user.controller.js` | Handles registration, sign-in, logout, profile updates, and history requests.                       |

**backend/src/models/**

| File               | Purpose                                                                       |
| ------------------ | ----------------------------------------------------------------------------- |
| `meeting.model.js` | Stores meeting visits, room codes, dates, and host names for signed-in users. |
| `room.model.js`    | Stores room codes, ownership, and recorded host names.                        |
| `session.model.js` | Stores session token digests and expiration dates.                            |
| `user.model.js`    | Stores profile names, usernames, and password hashes.                         |

**backend/src/routes/**

| File              | Purpose                                                                      |
| ----------------- | ---------------------------------------------------------------------------- |
| `users.routes.js` | Maps the account, session, profile, and history endpoints to their handlers. |

**backend/src/security/**

| File         | Purpose                                                                           |
| ------------ | --------------------------------------------------------------------------------- |
| `request.js` | Checks request origins, resolves client IP addresses, and supplies rate limiters. |
| `session.js` | Issues and revokes session cookies and identifies returning guests.               |

**frontend/**

| File                | Purpose                                                                      |
| ------------------- | ---------------------------------------------------------------------------- |
| `.gitignore`        | Keeps frontend build outputs, coverage, and local tool files out of Git.     |
| `README.md`         | Additional development and production notes for the frontend.                |
| `index.html`        | HTML entry point with MeetMe metadata, favicon, and React mount point.       |
| `package.json`      | Frontend runtime requirements, npm scripts, and dependencies.                |
| `package-lock.json` | Pins frontend dependencies for reproducible npm installs.                    |
| `vite.config.js`    | Configures the React build, development API and WebSocket proxy, and Vitest. |

**frontend/public/**

| File                    | Purpose                                                       |
| ----------------------- | ------------------------------------------------------------- |
| `logo3.png`             | Video-call illustration on the signed-in Home page.           |
| `manifest.json`         | App name, launch URL, display mode, and installation icons.   |
| `meetme-logo-192.png`   | Logo used in app headers, the browser tab, and install icons. |
| `meetme-logo-512.png`   | Larger logo for the app manifest.                             |
| `meetme-video-call.jpg` | Video-call photograph on the landing page.                    |
| `robots.txt`            | Crawler instructions for the site.                            |
| `theme.js`              | Applies the saved or system theme before React renders.       |

**frontend/src/**

| File            | Purpose                                                                    |
| --------------- | -------------------------------------------------------------------------- |
| `App.jsx`       | Declares routes, sign-in redirects, and the legacy history and room links. |
| `App.test.jsx`  | Tests routing, guest room creation, account edits, and meeting history.    |
| `index.css`     | Global theme variables, typography, and shared base styles.                |
| `index.jsx`     | Mounts the React app and loads global styles.                              |
| `setupTests.js` | Registers DOM assertions for Vitest.                                       |

**frontend/src/components/**

| File                      | Purpose                                                                          |
| ------------------------- | -------------------------------------------------------------------------------- |
| `AccountHeader.jsx`       | Shared header with navigation, theme controls, and sign-out.                     |
| `BrandLink.jsx`           | Reusable MeetMe logo and brand link.                                             |
| `MeetingChat.jsx`         | Shows room messages and handles the chat composer.                               |
| `MeetingHistory.jsx`      | Lists saved meetings with dates, host names, and Rejoin links.                   |
| `MeetingLobby.jsx`        | Shows the pre-join preview, device toggles, and display-name field.              |
| `MeetingParticipants.jsx` | Shows participant count and names.                                               |
| `MeetingStage.jsx`        | Lays out media, handles host requests, and provides invite copying and feedback. |
| `MeetingStage.test.jsx`   | Tests copy confirmation timing and the manual copy dialog.                       |
| `ResponsiveNav.jsx`       | Switches account navigation to a collapsible menu at narrow widths.              |
| `ThemeToggle.jsx`         | Switches between light and dark themes.                                          |

**frontend/src/contexts/**

| File                   | Purpose                                                                     |
| ---------------------- | --------------------------------------------------------------------------- |
| `AuthContext.jsx`      | Loads sessions and provides account, sign-in, profile, and history actions. |
| `ColorModeContext.jsx` | Tracks and persists the selected color theme.                               |

**frontend/src/hooks/**

| File                 | Purpose                                                                        |
| -------------------- | ------------------------------------------------------------------------------ |
| `useMeetingPeers.js` | Manages Socket.IO events, WebRTC peers, media tracks, and connection recovery. |

**frontend/src/pages/**

| File                 | Purpose                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `Account.jsx`        | Shows the profile editor and meeting history in My account.                                                  |
| `Home.jsx`           | Lets signed-in users start rooms or enter a meeting code.                                                    |
| `VideoMeet.jsx`      | Manages the transition from lobby to call and handles camera, microphone, screen sharing, and chat controls. |
| `authentication.jsx` | Renders the registration and sign-in forms.                                                                  |
| `landing.jsx`        | Introduces MeetMe and provides sign-in and guest entry points.                                               |

**frontend/src/styles/**

| File                        | Purpose                                                                        |
| --------------------------- | ------------------------------------------------------------------------------ |
| `account.module.css`        | Styles the profile card and name editor.                                       |
| `accountHeader.module.css`  | Styles the shared header and responsive account navigation.                    |
| `authentication.module.css` | Styles the authentication page and forms.                                      |
| `cameraStatus.module.css`   | Styles camera-status text used across the meeting interface.                   |
| `history.module.css`        | Styles history cards, centered host labels, and Rejoin links.                  |
| `home.module.css`           | Styles the Home page, room entry form, and illustration.                       |
| `landing.module.css`        | Styles the landing page, hero photo, and calls to action.                      |
| `meetingChat.module.css`    | Styles the chat panel, message list, and composer.                             |
| `meetingLobby.module.css`   | Styles the pre-join lobby, media preview, and device controls.                 |
| `meetingStage.module.css`   | Styles the call layout, participant tiles, join requests, and invite feedback. |
| `themeToggle.module.css`    | Styles the light and dark theme toggle.                                        |
| `videoComponent.module.css` | Styles the meeting shell and in-call control bar.                              |

**frontend/src/utils/**

| File               | Purpose                                                                |
| ------------------ | ---------------------------------------------------------------------- |
| `RequireAuth.jsx`  | Protects account routes and remembers where to return after sign-in.   |
| `api.js`           | Makes same-origin JSON requests and handles failures and timeouts.     |
| `meetingRoutes.js` | Validates room codes, builds invite paths, and requests new rooms.     |
| `meetingVideo.js`  | Defines camera capture and outgoing video encoding settings.           |
| `shareAudio.js`    | Mixes shared-screen audio with the microphone when both are available. |

</details>

## Manual checks

Start both development servers. Use two browser sessions and a test database for checks that create accounts or save meeting history.

| Area                  | What to check                                                                                                                                             | Expected result                                                                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in and sessions  | Open `/account` while signed out. Sign in, reload the account page, then log out.                                                                         | MeetMe takes you to sign-in and returns you to your account afterward. Reload preserves the session. Logout sends you back to sign-in.              |
| Invites and admission | Start a room and select **Copy invite**. Open the link in a private window and request to join. Try **Decline**, then request again and select **Admit**. | The copy notification disappears after three seconds. Decline leaves the guest outside the call. Admit lets the guest enter.                        |
| Camera and microphone | In a two-person call, turn your camera and microphone off and back on.                                                                                    | The other participant sees the camera state change and hears you again when you unmute.                                                             |
| Screen sharing        | Share a screen in a supported browser while your microphone is on. Stop sharing and return to the call.                                                   | The other participant sees the shared screen and can still hear your microphone. The call returns to the camera view after sharing stops.           |
| Chat and reconnect    | Exchange messages, interrupt one participant's connection briefly, then reconnect.                                                                        | The call recovers, and previously displayed messages appear once.                                                                                   |
| Profile and history   | Edit your full name, reload, join a room while signed in, and return to **Meeting history**. Select **Rejoin** on that entry.                             | The name persists and appears in the next meeting lobby. History shows the room ID, date, and host name when available. Rejoin opens the same room. |
| Desktop and mobile    | Open the account menu, join requests, and meeting history at desktop and narrow mobile widths.                                                            | Controls stay visible and usable. Host labels are centered on their history cards.                                                                  |

Run the automated frontend tests and production build from the repository root.

```bash
npm test
npm run build
```

## Author

Built by Vishnu Vardhan Reddy. [Portfolio](https://pothireddyvishnu.me) · [GitHub](https://github.com/pothireddyvishnu) · [LinkedIn](https://www.linkedin.com/in/pothireddyvishnu)
