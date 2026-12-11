# MeetMe

MeetMe uses React and Vite for the browser app, Express and MongoDB for accounts and meeting history, and Socket.IO with WebRTC for calls.

## Local development

Use Node.js 22.12 or a newer supported LTS release. Set `MONGO_URI` in `backend/.env` or the environment.

```sh
npm ci --prefix backend
npm ci --prefix frontend
npm run dev --prefix backend
```

In another terminal, run `npm start --prefix frontend` and open `http://localhost:3000`. Vite proxies the API and Socket.IO to `REACT_APP_BACKEND_URL` in `frontend/.env` when set, or to `http://127.0.0.1:8000` by default. `MEETME_DEV_BACKEND` overrides both. The browser always talks to the origin serving MeetMe.

Run `npm test --prefix frontend` for the frontend tests.

## Production

Build the browser app and run the Express service from the same checkout.

```sh
npm ci --prefix frontend --include=dev
npm run build --prefix frontend
npm ci --prefix backend --omit=dev
npm run prod --prefix backend
```

Set `MONGO_URI`, `NODE_ENV=production`, and `PUBLIC_ORIGIN` to the actual HTTPS address serving the app. The hosting service can set `PORT`. Route HTTP and WebSocket traffic to this service. Use `/api/health` as its health check. Set `TRUST_PROXY_HOPS` only when a trusted reverse proxy adds the visitor address and its hop count is known. Keep one signaling instance for shared room admission and chat.

For calls across restrictive or separate networks, configure a TURN service that supports time-limited shared-secret credentials. Set `TURN_URLS` to its comma-separated relay URLs, such as `turn:turn.example.com:3478?transport=udp,turns:turn.example.com:5349?transport=tcp`, and `TURN_SHARED_SECRET` to the relay’s shared secret. MeetMe issues temporary browser credentials after room admission.

## Meeting access

The person who starts a room is its host. Guests request admission from the host. Signed-in participants see a history entry after admission, and reconnecting to the same call preserves the entry. Previously shared eight-character invite URLs redirect to the current route. For a legacy room, MeetMe uses the earliest recorded account as the host when available. If the room has no recorded account, the first visitor becomes its host.

After upgrading, sign in again to obtain a new session. Existing accounts and meeting history carry over.
