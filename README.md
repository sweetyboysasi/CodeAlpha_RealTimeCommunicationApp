# SYNCSPACE — Real-Time Communication & Collaboration Platform

**Connect. Communicate. Collaborate.**

SYNCSPACE is a full-stack real-time video conferencing and collaboration platform built with React, Vite, Node.js, Express, Socket.IO, WebRTC, and MongoDB/Mongoose.

## Features

1. **Authentication & User Profiles**
   - Account registration, login, and logout backed by server-side `bcryptjs` password hashing and JWT sessions (`Authorization: Bearer` header + `HttpOnly; Secure; SameSite=None; Partitioned` cookie).
   - Profile management with display name, avatar upload (or color preset), theme preference, and password updates.
   - Protected routes on both frontend and backend.
2. **Multi-User WebRTC Video Calling**
   - Unique room ID generation and room joining (with optional passcode protection for private meetings).
   - Full Socket.IO signaling flow (`webrtc:offer`, `webrtc:answer`, `webrtc:ice-candidate`).
   - Camera on/off, microphone mute/unmute, participant list, live connection state, and graceful leave/end controls.
3. **Screen Sharing**
   - Uses the browser Screen Capture API (`getDisplayMedia`) and WebRTC `RTCRtpSender.replaceTrack` to switch seamlessly between camera and shared screen.
   - Handles permission cancellations and browser stop-sharing events automatically.
4. **Protected File Sharing**
   - Authenticated room participants can upload documents, images, PDFs, CSVs, Office decks, and ZIP archives.
   - Server-side MIME type and extension allowlisting, configurable size limit, UUID disk naming, path-traversal confinement, and live Socket.IO broadcast notifications.
5. **Real-Time Collaborative Whiteboard**
   - Shared HTML5 canvas per room with mouse and touch pointer events.
   - Pen, eraser, text tool, color palette, brush size slider, undo, and clear.
   - Normalized coordinates (`0..1`) keep drawings aligned across desktop and mobile screens.
   - Server-authoritative state with idempotent stroke IDs so late joiners receive existing drawings immediately.
6. **Live Room Chat & Dual-Theme UI**
   - Persisted per-room text chat synced over Socket.IO.
   - Full Light and Dark theme support with responsive desktop and mobile layouts.

## Project Structure

```text
├── backend/
│   ├── app.ts                    # Express app factory (Helmet, CORS, JSON limits, /api)
│   ├── config/
│   │   ├── db.ts                 # MongoDB/Mongoose connection + in-memory dev fallback
│   │   └── env.ts                # Zod-validated env config, ICE servers, origin allowlist
│   ├── controllers/
│   │   ├── authController.ts     # Register, login, logout, profile, password change
│   │   ├── fileController.ts     # Upload, list, download, delete shared files
│   │   └── meetingController.ts  # Create, list, join, inspect, end meetings
│   ├── db/
│   │   └── repository.ts         # Unified data access layer (Mongoose / local store)
│   ├── middleware/
│   │   ├── auth.ts               # JWT + cookie verification & CSRF origin check
│   │   └── upload.ts             # Multer secure file upload middleware
│   ├── models/
│   │   ├── Meeting.ts            # Mongoose Meeting schema
│   │   ├── SharedFile.ts         # Mongoose SharedFile schema
│   │   └── User.ts               # Mongoose User schema
│   ├── routes/
│   │   └── api.ts                # Organized REST API router
│   ├── socket/
│   │   └── index.ts              # Authenticated Socket.IO signaling & sync handlers
│   └── utils/
│       ├── validation.ts         # Zod schemas, allowlists, path confinement helpers
│       └── validation.test.ts    # Unit tests (node:test)
├── src/
│   ├── api/client.ts             # Typed REST API client
│   ├── components/               # Avatar, ChatPanel, FilesPanel, ThemeToggle, VideoTile, WhiteboardPanel, WorkspaceLayout
│   ├── context/                  # AuthContext, ThemeContext
│   ├── pages/                    # Landing, Login, Register, Dashboard, Create, Join, MeetingRoom, Profile
│   ├── types/index.ts            # Shared TypeScript interfaces
│   ├── utils/                    # format.ts & format.test.ts
│   ├── webrtc/peerManager.ts     # WebRTC RTCPeerConnection mesh manager
│   ├── App.tsx                   # Client-side router & protected route guard
│   ├── index.css                 # Tailwind v4 setup + @custom-variant dark
│   └── main.tsx                  # React entry point
├── server.ts                     # HTTP + Express + Socket.IO + Vite entry point
├── .env.example                  # Placeholder environment variables
└── package.json
```

## Setup & Running Locally

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your values (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
3. **Start the development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.
4. **Build for production**
   ```bash
   npm run build
   npm start
   ```

## MongoDB Setup

- **Local MongoDB**: Install MongoDB Community Server and set:
  ```env
  MONGODB_URI=mongodb://127.0.0.1:27017/syncspace
  ```
- **MongoDB Atlas**: Create a free M0 cluster, create a database user, allowlist your server IP, and set:
  ```env
  MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/syncspace
  ```
- **When `MONGODB_URI` is unset (or unavailable)**: SYNCSPACE automatically switches to a clearly labelled **in-memory development database** so every feature works right away without external setup. Data in memory resets whenever the server restarts; set `MONGODB_URI` for permanent MongoDB Atlas persistence.

## Environment Variables

All variables are **optional in development**. SYNCSPACE uses built-in safe defaults when they are unset.

| Variable | Description |
| --- | --- |
| `PORT` | HTTP server port (default `3000`). |
| `NODE_ENV` | `development` or `production` (default `development`). |
| `APP_URL` | Optional public base URL for explicit same-origin matching. |
| `CORS_ORIGIN` | Optional comma-separated allowlist of allowed origins (same-origin requests via `Host` / `X-Forwarded-Host` are allowed automatically). |
| `MONGODB_URI` | Optional MongoDB connection string for Mongoose persistence (always selects database `syncspace`). Falls back to in-memory database when unset. |
| `JWT_SECRET` | Optional secret signing key for JWTs (generate with `openssl rand -hex 32`). Auto-generates a temporary random 32-byte key per process when unset. |
| `JWT_EXPIRES_IN` | Token expiration window (default `7d`). |
| `MAX_UPLOAD_MB` | Maximum file upload size in MB (default `10`). |
| `UPLOAD_DIR` | Server directory for uploaded files (default `uploads`). |
| `STUN_SERVER_URLS` | Comma-separated STUN servers for WebRTC ICE negotiation (default `stun:stun.l.google.com:19302`). |
| `TURN_SERVER_URL` | Optional TURN relay server URL for symmetric NAT/firewall traversal. |
| `TURN_USERNAME` | Optional TURN server username (served only to authenticated users). |
| `TURN_CREDENTIAL` | Optional TURN server credential (served only to authenticated users). |

## WebRTC Security & Production Notes

- WebRTC encrypts peer-to-peer media streams natively using **DTLS-SRTP**.
- Signaling runs over **Socket.IO** and must be deployed behind **HTTPS/WSS** in production (browsers also require a secure context for `getUserMedia` and `getDisplayMedia`).
- **STUN vs TURN**: Default public STUN servers work on most residential/office networks, but **reliable production calls across symmetric NATs and corporate firewalls require a TURN server** (e.g., coturn or a managed TURN provider) configured via `TURN_SERVER_URL`, `TURN_USERNAME`, and `TURN_CREDENTIAL`.
- SYNCSPACE does **not** claim to implement custom end-to-end encryption beyond WebRTC's standard DTLS-SRTP media transport and HTTPS/WSS signaling.

## Testing

Run unit tests with Node's built-in test runner via `tsx`:

```bash
npx --yes tsx --test backend/utils/validation.test.ts
npx --yes tsx --test src/utils/format.test.ts
```

Manual end-to-end testing checklist:
1. Register two accounts in separate browser windows/profiles.
2. Create a room with Account A (test both standard and private passcode-protected rooms).
3. Join the same room ID from Account B and verify live video/audio negotiation and participant status updates.
4. Start and stop screen sharing; confirm the video track switches cleanly back to the camera.
5. Upload a PDF/PNG/TXT file from Account A and download it from Account B.
6. Draw, add text, undo, and clear on the collaborative whiteboard and confirm real-time sync between both windows.
7. Toggle Light and Dark themes across all pages and verify contrast and mobile responsiveness.
