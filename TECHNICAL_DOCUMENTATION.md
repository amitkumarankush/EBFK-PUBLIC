# EBFK-PUBLIC — Technical Project Documentation

> **Audit Basis:** This documentation reflects direct source-code inspection of the `EBFK-PUBLIC` repository synced with GitHub `origin/main` at commit `ff1f868` (`backend/`, `frontend/`, `api/`, `package.json`, `vercel.json`, `.gitignore`, and `README.md`). Every architectural claim, data model, endpoint specification, implementation status, and limitation maps directly to verified files in the workspace. Where runtime behavior depends on external credentials or live deployment state not present locally, it is explicitly noted.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Brief Overview of Technical Approach](#2-brief-overview-of-technical-approach)
3. [Technologies Used](#3-technologies-used)
4. [Implementation Decisions](#4-implementation-decisions)
5. [Features and Functional Implementation](#5-features-and-functional-implementation)
6. [Limitations](#6-limitations)
7. [Potential Future Implementations](#7-potential-future-implementations)
8. [Relevant Source Code and Project Files](#8-relevant-source-code-and-project-files)
9. [System Architecture and Data Flow](#9-system-architecture-and-data-flow)
10. [Conclusion](#10-conclusion)

---

## 1. Project Overview

### 1.1 Project Name
**EBFK-PUBLIC** (rendered on the landing hero as *"Environment बोले, Fix करो Public"*, npm package name `ebfk-public`).

### 1.2 Brief Introduction
EBFK-PUBLIC is a full-stack civic-issue reporting and community verification web application. It enables citizens to document local environmental and public infrastructure issues with geotagged photos or videos, verifies evidence against reported map coordinates, ranks open and resolved issues by risk severity and community engagement, supports localized civic discussions, and tracks issue resolution through community-audited "before and after" proof verification.

### 1.3 Problem Statement
Municipal issue reporting often suffers from three recurring gaps:
1. **Unverified or duplicate submissions:** Multiple citizens report the same hazard with inconsistent locations, or submit unverified/synthetic imagery without location context.
2. **Lack of severity-based prioritization:** High-risk hazards (e.g., deep road damage in active traffic lanes, open drainage overflows) can be buried under newer minor complaints in chronological feeds.
3. **Unchecked closure claims:** Issues marked as "resolved" may remain unfixed on the ground without a mechanism for local witnesses to audit and reopen false closures.

### 1.4 Project Objectives
- Provide an accessible multi-page web interface for submitting civic reports with interactive 3D Google Maps / Leaflet map pinning, India-scoped address and sub-place search, automatic live-location detection, and media evidence uploads.
- Automatically cross-check attachment GPS metadata (`JPEG` EXIF/XMP and `MP4`/`MOV` location atoms) against pinned coordinates within a 150-meter threshold, and allow three local community members to verify unverified posts.
- Deduplicate and merge identical same-category evidence submitted within 150 meters.
- Optionally screen photos for synthetic/AI-generated indicators before publication, assign visual hazard scores (`0–10`, mapped to `Low`–`Critical`) asynchronously via the DeepSeek Vision API, and surface concise hazard explanations directly on issue cards.
- Close the accountability loop by requiring "after" proof photos when resolving issues and allowing local confirmers to verify or dispute resolutions with counter-proof.

### 1.5 Intended Users
- **Citizens / Local Residents:** Report neighborhood environmental and infrastructure problems, browse local feeds, confirm nearby issues, upvote/support priorities, and participate in city-specific discussions.
- **Original Reporters:** Manage their submitted issues (edit details/photos, mark issues as resolved with proof, or delete posts via themed confirmation dialogs).
- **Community Confirmers / Local Witnesses:** Corroborate unverified issues in their matching city/state and audit resolution claims via notification prompts (confirming resolution or submitting dispute proof to reopen the issue).
- **Civic Evaluators / Municipal Observers:** Inspect normalized regional severity rankings (`Critical`, `High`, `Medium`, `Low`), topic distributions, 3D map previews, and verified before/after resolution records on the public Leaderboard and Resolved feeds.

### 1.6 Core Value Proposition
EBFK-PUBLIC combines **automated media provenance checks** (EXIF/XMP/QuickTime GPS matching, SHA-256 duplicate merging, optional AI synthetic screening, and asynchronous visual risk scoring with user-facing explanations) with **community-sourced validation** (3-witness local confirmations and post-resolution dispute reopening) and **progressive 3D mapping & Indian administrative location normalization** on a lightweight, dependency-minimal stack.

### 1.7 High-Level Functionality

| Perspective | Capabilities |
| :--- | :--- |
| **End-User Perspective** | Sign in with Google (auto-detecting city/state on login and updating automatically during travel >= 3 km), configure cascading Indian State/City profile, pin problems on live 3D Google Maps (or Leaflet fallback), search streets/towns/sub-places, upload photo/video evidence with live GPS check, browse/filter/like/confirm/flag reports in `City Problem` with visible AI risk explanations, inspect top 100 open & resolved risk rankings in `Leaderboard`, discuss city issues in `Opinion`, track personal activity in `Profile`, resolve issues with "After" photos, and verify or dispute resolutions via real-time notification alerts. |
| **Technical Perspective** | Static HTML/CSS/vanilla-JS MPA (9 HTML pages, 9 stylesheets, 14 client JS modules) served behind Vercel (proxying `/api/*` to a Node.js `node:http` server on Render), backed by MongoDB Atlas (15 collections + `GridFSBucket` media store), optional Cloudinary image storage via REST API, Google OAuth ID token verification (`google-auth-library`), DeepSeek Vision API screening & leased background worker, progressive Google Maps JS 3D / Earth / Leaflet + Nominatim/Photon/Overpass/BigDataCloud geo integrations, and Server-Sent Events (`/api/events`) with polling fallback. |

---

## 2. Brief Overview of Technical Approach

### 2.1 Overall System Architecture
The application uses a **decoupled static frontend + monolithic Node.js API backend** architecture:
- **Frontend (`frontend/`):** Nine standalone HTML pages styled with modular CSS and driven by 14 vanilla client-side JavaScript modules (`defer` scripts, no framework, no transpilation or bundler).
- **Backend (`backend/`):** A pure Node.js HTTP server (`backend/server.mjs`) built directly on `node:http` without Express or third-party web frameworks. At startup (`loadLocalEnvFiles()`), it loads environment variables from `.env`, `.env.local`, `.env.production`, `.vnv`, `backend/.env`, `backend/.vnv`, and `/etc/secrets/{.env,.env.local,.vnv}` (without overwriting pre-populated `process.env` values). It exposes all REST and SSE endpoints under `/api/*` and can also serve `frontend/` static assets directly.
- **Hosting Split (`vercel.json` + Render):** In production (`vercel.json`), Vercel serves `frontend/*.html`, `frontend/css/**`, `frontend/js/**`, and `frontend/assets/**` via `@vercel/static` and reverse-proxies all `/api/(.*)` traffic to `https://ebfk-public.onrender.com/api/$1`. This keeps frontend pages and `/api/*` calls on the same browser origin so `HttpOnly; SameSite=Strict` session cookies work seamlessly. (Note: `api/index.mjs` exists as a Vercel Serverless Function adapter for `handleRequest`, but `vercel.json` does not route to it.)

### 2.2 Frontend and Backend Interaction
1. **Authentication & Auto-Location Handshake:** On load, `frontend/js/account.js` checks `GET /api/community/account`. When signing in, it requests a 64-hex-character nonce from `GET /api/community/account/google-config` (`ebfk_google_nonce` cookie), renders the Google Identity Services button, and posts the ID token to `POST /api/community/account/google`. Immediately after login (or if profile `city`/`state` is incomplete, or upon return/visibility when geolocation permission is `granted`), `account.js` invokes `EbfkLocations.detectCurrentLocation()`, normalizes the detected Indian state/city via `india-locations.js`, and persists it via `POST /api/community/account/profile`.
2. **Dynamic Maps Config Handshake:** On `report.html`, `explore.html`, `city-problems.html`, and `leaderboard.html`, `frontend/js/google-maps-3d.js` fetches `GET /api/maps-config`. When a Google Maps API key is present, it dynamically injects the Google Maps JS `v=beta` SDK (`marker` + optional `maps3d` libraries) and mounts tilted/rotatable 3D maps and 3D Earth views; when unconfigured or if `gm_authFailure` triggers, views fall back automatically to Leaflet/OSM (`report.js`) or Google Maps Embed `<iframe>` (`explore.js`, `leaderboard.js`).
3. **Real-Time Propagation:** Mutating actions call `notifyReportChange()`, broadcasting `event: reports\ndata: updated\n\n` to connected SSE clients on `GET /api/events`. Frontend pages re-fetch fresh state upon receiving events or via periodic polling timers.

### 2.3 Request-Response Lifecycle
Every HTTP request entering `handleRequest(req, res)` in `backend/server.mjs` traverses the following stages:
1. **Security Header Injection:** Sets `X-Content-Type-Options: nosniff` on every response.
2. **URL & Method Parsing:** Constructs a `URL` object from `req.url`.
3. **Rate Limiting (`permitsRequest`):** For `POST`, `PATCH`, and `DELETE` requests to `/api/*`, checks an in-memory 60-second counter keyed by `req.socket.remoteAddress + ':' + limit` (`12/min` for `/api/reports` & `/api/photo-location`, `20/min` for `/api/community/account/*`, `60/min` for other mutating routes). Returns `429` with `Retry-After: 60` when exceeded.
4. **Route Dispatch:**
   - Health, Maps Config & Media GPS check (`/api/health`, `/api/maps-config`, `/api/photo-location`)
   - Community router (`handleCommunity` in `backend/community-mongo.mjs` for `/api/community/*`)
   - Report mutations (`POST /api/reports`, `/like`, `PATCH`/`DELETE /api/reports/:id`, `/flag`, `/resolve`)
   - Read-only `GET` queries (`/api/resolved-feed`, `/api/user/me/activity`, `/api/reports/:id`, `/api/city-topics`, `/api/feed`, `/api/reports`, `/api/ranking/reports`, `/api/ranking/resolved`, `/api/events`, `/api/media/:id`)
   - Static file serving (`frontend/` files matching a strict path allowlist regex)
5. **Centralized Error Handling:** Caught exceptions with an explicit `error.status` emit that HTTP status and message; unexpected failures log concise error diagnostics and return `503`.

### 2.4 Data Flow
- **Media Upload & Storage Pipeline:** Reports submit base64-encoded attachments inside JSON (`POST /api/reports`, max `72 MB` HTTP body, max `50 MB` decoded total across 1–10 files). After optional DeepSeek synthetic screening and hardened GPS EXIF/XMP/QuickTime inspection on the raw binary buffers, `save()` in `backend/reports-mongo.mjs` uploads image attachments to Cloudinary (`EBFK-PUBLIC` folder, returning `url` + `publicId` stored in `reportPhotoAssets`) when `CLOUDINARY_URL` is configured, and falls back to MongoDB `GridFSBucket` (`reportMedia`) for videos or if Cloudinary is disabled/fails. All stored media is referenced internally via `/api/media/<mediaId>`.
- **Feed & Ranking Flow:**
  - `GET /api/feed` uses a composite keyset cursor (`riskLevel:verified:_id`) returning **3 reports per page** ordered by `{ riskLevel: -1, verified: -1, _id: -1 }` excluding resolved/deleted items.
  - `GET /api/ranking/reports` and `GET /api/ranking/resolved` return open and resolved non-private reports to `leaderboard.js`, which canonicalizes state/city names via `EbfkLocations`, filters mismatched city/state records, computes regional summaries, and sorts by risk tier and weighted score (`score * 8 + 20 * (likes / (likes + 20))`) up to the top 100 items per list.

### 2.5 API Communication
All API routes implemented in `backend/server.mjs` and `backend/community-mongo.mjs`:

#### Core Report, Maps, Feed, Media & Utility Endpoints (`backend/server.mjs`)

| Method | Endpoint | Auth Required | Purpose & Key Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | No | Pings MongoDB (`db.command({ping:1})`); returns `{status:'ready'}` or `503` with classified `reason`. |
| `GET` | `/api/maps-config` | No | Scans explicit Google Maps env keys + matching `AIza...` env vars; returns `{enabled, apiKey, mapId, photorealistic, reason}`. |
| `POST` | `/api/photo-location` | No | Accepts raw `image/jpeg` (`image/jpg` normalized), `video/mp4`, or `video/quicktime` body (`<=50 MB`) + optional `?lat=&lon=`; extracts EXIF/XMP/QuickTime GPS and returns `{gps, verification}`. |
| `POST` | `/api/reports` | Yes (+ city/state) | Publishes or merges a civic report (1–10 attachments, `<=50 MB` decoded). Runs synthetic image check if `DEEPSEEK_API_KEY` is set, runs GPS check, deduplicates within 150 m, triggers SSE & async risk worker. |
| `GET` | `/api/feed` | Optional | Cursor-paginated open reports (`?before=risk:verified:id`), 3 items/page, sorted by risk tier, verification, and recency. |
| `GET` | `/api/reports` | No | Returns all non-deleted reports sorted descending by `_id`. |
| `GET` | `/api/reports/:id` | Optional | Returns a single report with author metadata, `canManage`, `confirmed`, and `communityConfirmations`. |
| `PATCH` | `/api/reports/:id` | Yes (Owner) | Updates `title`, `description`, `category`, `location`, `city`, `state`, and retained/new photos (up to 6 new photos, `<=15 MB` each). |
| `DELETE` | `/api/reports/:id` | Yes (Owner) | Soft-deletes a report (`deleted: true`). Resolved reports require `X-EBFK-Source: profile` header (`403` otherwise). |
| `POST` | `/api/reports/:id/like` | Yes | Toggles like in `reportLikes` (requires header `X-EBFK-Action: like`), updates `likeCount`, notifies author, broadcasts SSE. |
| `POST` | `/api/reports/:id/flag` | Yes (Non-owner) | Upserts a moderation flag into `reportFlags` with reason (max 200 chars). |
| `POST` | `/api/reports/:id/resolve` | Yes (Owner) | Uploads `afterPhoto` / `afterImage` (`<=15 MB`), marks `status: 'resolved'`, notifies all local confirmers (`issue-resolved-verify`). |
| `GET` | `/api/resolved-feed` | Optional | Lists up to 60 resolved reports filtered by optional `?city=`, `?category=`, `?timeframe=` (`this-week`, `this-month`). |
| `GET` | `/api/ranking/reports` | No | Returns all open, non-private, non-deleted reports (emails stripped) for leaderboard ranking. |
| `GET` | `/api/ranking/resolved` | No | Returns all resolved, non-private, non-deleted reports sorted by `riskLevel` and `resolvedAt`. |
| `GET` | `/api/city-topics` | No | Requires `?city=&state=`; returns top 10 open reports for that city/state ordered by `riskLevel`, `likeCount`, `_id`. |
| `GET` | `/api/user/me/activity` | Yes | Returns signed-in user profile, active reports, resolved reports, opinions, and summary stats. |
| `GET` | `/api/media/:id` | No | Redirects (`302`) to Cloudinary URL if stored in `reportPhotoAssets`, or streams from GridFS (`reportMedia`) with HTTP `Range` (`206`) support. |
| `GET` | `/api/events` | No | Server-Sent Events stream (`text/event-stream`) emitting `event: reports` updates and 15-second comment heartbeats. |

#### Community, Account, Opinion & Notification Endpoints (`backend/community-mongo.mjs`)

| Method | Endpoint | Auth Required | Purpose & Key Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/community/account` | Optional | Returns `{account}` for active `ebfk_session` cookie, or `{account: null}`. |
| `GET` | `/api/community/account/google-config` | No | Issues `ebfk_google_nonce` `HttpOnly` cookie (`Max-Age=300`) and returns `{clientId, nonce}`. |
| `POST` | `/api/community/account/google` | No (Nonce cookie) | Verifies Google ID token + nonce via `google-auth-library`, upserts user in `accounts`, issues 24h `ebfk_session` cookie. |
| `POST` | `/api/community/account/profile` | Yes | Updates `city`, `state` (required), `name`, and optional `photo` on `accounts`. |
| `POST` | `/api/community/account/logout` | Optional | Deletes session record from `sessions` and clears `ebfk_session` cookie. |
| `POST` | `/api/community/account/login` | No | Legacy/backend-only email+password `scrypt` login endpoint (no corresponding UI or password signup endpoint). |
| `GET` | `/api/community/opinions` | Optional | Cursor-paginated opinions (10/page, `?city=`, `?before=`, `?opinion=`), hydrated with comment counts, supports, bookmarks, and linked report media. |
| `POST` | `/api/community/opinions` | Yes (+ city/state) | Creates an opinion (optionally linked to an existing `reportId`); notifies linked report author; triggers SSE. |
| `PATCH` | `/api/community/opinions/:id` | Yes (Owner) | Updates opinion `title`, `description`, `category`, `location`, `tags`, and optional custom image (`saveMediaDataUrl`). |
| `DELETE` | `/api/community/opinions/:id` | Yes (Owner) | Soft-deletes an opinion (`deleted: true`). |
| `GET`/`POST` | `/api/community/opinions/:id/support` | GET: Opt / POST: Yes | Queries or toggles `kind: 'support'` in `opinionActions`; notifies opinion author on new support; triggers SSE. |
| `GET`/`POST` | `/api/community/opinions/:id/bookmark` | GET: Opt / POST: Yes | Queries or toggles `kind: 'bookmark'` in `opinionActions`. |
| `GET`/`POST` | `/api/community/opinions/:id/flag` | GET: Opt / POST: Yes | Queries or records `kind: 'flag'` in `opinionActions` (Note: currently unused by `opinion.js` UI). |
| `GET`/`POST` | `/api/community/opinions/:id/comments` | GET: No / POST: Yes (+city/state) | Paginates comments (20/page) or creates comment/reply (`parentId`); notifies opinion author, parent commenter, and linked report author. |
| `GET`/`POST` | `/api/community/confirmations` | GET: Opt / POST: Yes (Matching city/state, non-owner) | Checks or records local confirmation in `confirmations`; enforces matching `city` & `state` and forbids self-confirmation; notifies author. |
| `GET` | `/api/community/notifications` | Yes | Paginates up to 30 notifications for signed-in user + returns `unreadCount`. |
| `POST` | `/api/community/notifications/read` | Yes | Marks all unread notifications for the user as `read: true`. |
| `POST` | `/api/community/notifications/:id/response` | Yes | Submits `'verified'` or `'disputed'` (with required `remarks` + `proofPhoto`) on an `issue-resolved-verify` notification; disputes reopen the report. |
| `POST` | `/api/community/suggestions` | Yes | Inserts suggestion text (max 500 chars) into `suggestions` (unused by current frontend). |
| `GET`/`POST` | `/api/community/polls` | GET: Opt / POST: Yes | Lists (10/page) or creates 2–6 option polls in `polls` (UI removed from `opinion.html`). |
| `POST` | `/api/community/polls/:id/vote` | Yes | Records unique vote in `pollVotes` (UI removed from `opinion.html`). |

### 2.6 Database Interactions
MongoDB (`process.env.MONGODB_DATABASE || 'ebfk_public'`) is accessed lazily via cached connection promises (`pending` in `community-mongo.mjs` and `connecting` in `reports-mongo.mjs`) with `maxPoolSize: 30`, `serverSelectionTimeoutMS: 5000`, and `waitQueueTimeoutMS: 5000`.

| Collection / Bucket | Primary Purpose | Verified Indexes |
| :--- | :--- | :--- |
| `accounts` | User identities (`googleSubject`, `email`, `name`, `city`, `state`, `photo`, optional `salt`/`hash`). | `{email: 1}` (unique), `{googleSubject: 1}` (unique, sparse) |
| `sessions` | SHA-256 hashed session tokens mapped to `accountId` and `expiresAt` (24h). | `{expiresAt: 1}` (`expireAfterSeconds: 0` TTL) |
| `reports` | Civic issue records, coordinates, verification status, evidence array, `risk`, `riskLevel`, `riskAssessment`, `resolvedData`, `disputedResolution`. | `{riskLevel:-1, verified:-1, _id:-1}`, `{cityKey:1, stateKey:1, riskLevel:-1, likeCount:-1, _id:-1}`, `{category:1, 'coordinates.lat':1}`, `{'riskAssessment.status':1, _id:1}`, `{createdAt:-1}` |
| `reportLikes` | Tracks per-user likes (`reportId`, `visitor`). | `{reportId: 1, visitor: 1}` (unique) |
| `counters` | Atomic sequential integer IDs (`_id: 'reports'`, `_id: 'media'`). | Default `_id` |
| `reportPhotoAssets` | Maps numeric `mediaId` to Cloudinary `url`, `publicId`, `length`, `type`. | Default `_id` |
| `reportMedia` (GridFS) | Fallback binary storage (`reportMedia.files`, `reportMedia.chunks`) for videos and non-Cloudinary photos. | GridFS default indexes |
| `reportFlags` | User-submitted moderation flags on report posts (`reportId`, `accountId`, `reason`). | Default `_id` |
| `opinions` | Community discussion threads optionally linked to `reportId`. | `{cityKey: 1, _id: -1}` |
| `comments` | Comments and nested `parentId` replies on opinions. | `{opinionId: 1, _id: 1}` |
| `opinionActions` | Stores `support`, `bookmark`, and `flag` interactions per user/opinion. | `{opinionId: 1, kind: 1, accountId: 1}` (unique) |
| `confirmations` | Local resident confirmations (`local: true`) per `reportId` and `accountId`. | `{reportId: 1, accountId: 1}` (unique) |
| `notifications` | User alerts (`report-like`, `report-confirm`, `report-merged`, `report-comment`, `opinion-support`, `opinion-comment`, `comment-reply`, `issue-resolved-verify`, `resolution-verified`, `resolution-disputed`). | `{accountId: 1, _id: -1}` |
| `polls` & `pollVotes` | Community polls and unique votes (currently dormant in UI). | `pollVotes`: `{pollId: 1, accountId: 1}` (unique) |
| `suggestions` | User suggestion submissions (currently dormant in UI). | Default `_id` |

### 2.7 External Service Integrations
- **Google Identity Services (GIS):** Client-side popup sign-in (`https://accounts.google.com/gsi/client`) paired with server-side ID token verification via `google-auth-library`.
- **Google Maps JS API (`v=beta`, `marker` + `maps3d`) & Google Maps Embed/Search:** Live 3D tilted hybrid/vector maps and Photorealistic 3D Earth (`Map3DElement`) via `google-maps-3d.js`, gracefully falling back to `maps.google.com` `<iframe>` embeds or Leaflet/OSM when unconfigured.
- **Leaflet (`1.9.4`) & OpenStreetMap Tiles:** Interactive fallback map picker (`unpkg.com/leaflet@1.9.4` + `tile.openstreetmap.org`) on `report.html`.
- **Nominatim, Photon, Overpass & BigDataCloud:** Progressive India-scoped address/sub-place search (`nominatim.openstreetmap.org`, `photon.komoot.io`, `overpass-api.de`) in `report.js` and 3-tier reverse geocoding (`Nominatim` -> `api.bigdatacloud.net` -> `Photon`) in `india-locations.js`.
- **Cloudinary Media API:** Optional REST integration (`https://api.cloudinary.com/v1_1/<cloud>/image/upload|destroy`) authenticated with HTTP Basic Auth parsed from `CLOUDINARY_URL`.
- **DeepSeek Vision API:** Optional REST integration (`https://api.deepseek.com/chat/completions`, default model `deepseek-flash`) used for pre-publish synthetic image screening (`DEEPSEEK_API_KEY`) and background hazard scoring (`REPORT_AI_ENABLED=1` + `DEEPSEEK_API_KEY`).

---

## 3. Technologies Used

| Category | Technology | Where Used | Why Used & Responsibility |
| :--- | :--- | :--- | :--- |
| **Languages** | JavaScript (ES Modules `.mjs`) | `backend/*.mjs`, `api/index.mjs` | Unified server runtime logic, async I/O, binary EXIF/XMP/MP4 parsing, and MongoDB access. |
| **Languages** | JavaScript (Browser ES2020+) | `frontend/js/*.js` (14 modules) | Client-side DOM rendering, state sync, canvas image compression, geolocation, 3D maps controller, and API calls without build tooling. |
| **Languages** | HTML5 & CSS3 | `frontend/*.html`, `frontend/css/*.css` | Semantic multi-page views, native `<dialog>`/`<details>` controls, CSS custom properties, and responsive layouts. |
| **Frontend Libraries** | Google Maps JS API (`v=beta`, dynamic) & Leaflet `1.9.4` (CDN w/ SRI) | `frontend/js/google-maps-3d.js`, `frontend/report.html`, `frontend/js/report.js` | Live 3D tilted satellite/hybrid maps, Photorealistic 3D Earth (`Map3DElement`), and Leaflet/OSM fallback map picker. |
| **Browser Web APIs** | `<dialog>`, `Canvas 2D`, `FileReader`, `Geolocation`, `Permissions`, `EventSource`, `Web Audio API`, `ResizeObserver`, `IntersectionObserver`, `Web Share` / `Clipboard` | `frontend/js/*.js` | Accessible modals & themed confirmations, client-side image compression, GPS lookup & travel detection, live SSE updates, synthesized notification chime, infinite scroll, and link sharing. |
| **Frameworks** | *None (Vanilla Stack)* | Entire codebase | Intentional zero-framework design: no React/Vue/Express/bundler; reduces build complexity and deployment footprint. |
| **Backend Runtime** | Node.js `>=24` (`node:http`, `node:crypto`, `node:stream`, `node:fs`, `fetch`, `FormData`) | `package.json`, `backend/server.mjs`, `backend/*.mjs` | Native HTTP server, multi-path `.env`/`.vnv`/Render secret loading, SHA-256 hashing, `scrypt` key derivation, streaming GridFS transfers, and native `fetch`. |
| **Database & Storage** | MongoDB (`mongodb` `^7.2.0`) & `GridFSBucket` | `backend/community-mongo.mjs`, `backend/reports-mongo.mjs` | Primary document store for accounts, sessions, reports, opinions, notifications, and fallback binary media bucket (`reportMedia`). |
| **Media CDN** | Cloudinary Image Upload REST API | `backend/cloudinary-media.mjs` | Offloads report photos to `EBFK-PUBLIC` folder and serves via `302` CDN redirect from `/api/media/:id`. |
| **Client Storage** | `localStorage` & `sessionStorage` | `account.js`, `opinion.js`, `profile.js`, `resolve.js`, `leaderboard.js`, `script.js` | Caches signed-in profile preview, travel geo-sync metadata, notification chime tracking, and powers offline/seed fallback in `opinion.js`. |
| **External APIs** | Google Identity Services + `google-auth-library` (`^11.3.4`) | `frontend/js/account.js`, `backend/community-mongo.mjs` | Passwordless Google OAuth Sign-In and cryptographic server-side JWT ID token verification. |
| **External APIs** | DeepSeek Chat Completions API | `backend/report-vision.mjs`, `backend/report-risk.mjs`, `backend/server.mjs` | Visual screening for synthetic images and structured JSON civic hazard severity scoring (`0–10` + `<20`-word explanation). |
| **External APIs** | Nominatim, Photon, Overpass API, BigDataCloud, OSM Tiles, Google Maps Embed | `frontend/js/report.js`, `india-locations.js`, `explore.js`, `leaderboard.js` | Address & local sub-place search, 3-tier reverse geocoding, map tiles, and fallback location previews. |
| **Security Tools** | `node:crypto` (`scrypt`, `timingSafeEqual`, `randomBytes`, `createHash`), `HttpOnly`/`SameSite=Strict` cookies | `backend/community-mongo.mjs`, `backend/server.mjs` | Session token hashing, Google OAuth nonce binding, timing-safe password comparison (legacy route), path traversal allowlist, and rate limiting. |
| **Build & Deployment** | Vercel Static + Rewrite Proxy (`vercel.json`) & Render | `vercel.json`, `README.md`, `package.json` | Hosts static frontend assets on Vercel and proxies `/api/*` to a persistent Render Node.js process (`BIND_ADDRESS=0.0.0.0`, `COMMUNITY_SECURE_COOKIE=1`). |

> **Verified Exclusion Check:** Only two npm dependencies exist in `package.json` (`google-auth-library` and `mongodb`), and both are actively imported and executed. No unused dependencies exist.

---

## 4. Implementation Decisions

### 4.1 Architecture Choices: Zero-Framework MPA & Native Node.js HTTP Server
- **What was chosen:** Separate static HTML pages (`index.html`, `explore.html`, `report.html`, `leaderboard.html`, `opinion.html`, `resolve.html`, `profile.html`, `notification.html`, `city-problems.html`) paired with a single `node:http` handler (`handleRequest` in `backend/server.mjs`).
- **Why it was chosen:** Eliminates build steps, bundle sizes, and framework runtime overhead while matching the Vercel static + Render API split cleanly.
- **Trade-offs:** No shared component templating on the frontend—structural markup such as `<header class="site-header">` is duplicated across HTML files, and global modal dialogs (`#auth-dialog`, `#ebfk-confirm-dialog`, `#notif-drawer`, `#resolve-issue-dialog`) are injected imperatively via `insertAdjacentHTML` in JS.

### 4.2 Progressive 3D Google Maps with Automatic Fallback
- **What was chosen:** A shared controller (`frontend/js/google-maps-3d.js`) powered by a runtime config endpoint (`GET /api/maps-config`) that discovers Google Maps keys across common `.env`/`.vnv`/Render secret variable names and upgrades map pickers and viewers to 3D tilted satellite/vector maps and Photorealistic 3D Earth (`Map3DElement`), rolling back transparently to Leaflet/OSM (`report.js`) or `<iframe>` embeds (`explore.js`, `leaderboard.js`) if unconfigured or if `window.gm_authFailure()` fires.
- **Why it was chosen:** Allows rich 3D inspection of roads, buildings, and terrain when a Google Cloud Maps key is configured while ensuring zero broken maps in local or unkeyed environments.
- **Trade-offs:** Requires exposing the Maps browser key via `GET /api/maps-config` (standard for Google Maps JS SDK, requiring HTTP referrer restrictions in Google Cloud Console); also uses a broad env-name regex scanner for `AIza...` keys if explicit keys aren't set.

### 4.3 Canonical India Location Directory & Auto-Travel Sync
- **What was chosen:** A client-side canonical directory (`frontend/js/india-locations.js`) enumerating India's 28 States and 8 Union Territories with typo/historical aliases (`STATE_ALIASES`, `CITY_ALIASES`), paired with 3-tier reverse geocoding (`Nominatim` -> `BigDataCloud` -> `Photon`), cascading state-isolated dropdowns in `profile.js`, and automatic login + travel-based profile updates (`>= 3 km` displacement or city change, 10-minute throttle) in `account.js`.
- **Why it was chosen:** External reverse geocoders frequently return district suffixes (*"Municipal Corporation"*, *"Tehsil"*) or alternate/legacy spellings (*"Bangalore"*, *"Orissa"*, *"Maharastra"*), which fragment city/state feeds and leaderboard groupings.
- **Trade-offs:** Unlisted towns/villages are accepted only via auto-detect or saved profile state (and excluded if belonging to a different state), and static city lists in `india-locations.js` require manual updates for newly created municipal bodies.

### 4.4 Progressive Multi-Provider Location Search with Overpass Sub-Places
- **What was chosen:** Concurrent queries to Nominatim and Photon (progressively updating the dropdown as each provider resolves), followed by a 4-second-capped Overpass API query for local neighborhoods, railway stations, hospitals, colleges, and markets when searching a town or when fewer than 10 hits return (`report.js`).
- **Why it was chosen:** Nominatim/Photon alone often miss granular local wards, colonies, and landmarks in Indian tier-2/tier-3 towns.
- **Trade-offs:** Relies on public Overpass API uptime and rate limits from the user's browser; mitigated by the 4-second `AbortController` cap so earlier Nominatim/Photon results remain usable.

### 4.5 Direct REST Integration & Serialized Write Queue
- **What was chosen:** Native `fetch` REST calls to Cloudinary (`backend/cloudinary-media.mjs`) and DeepSeek (`backend/report-vision.mjs`) without vendor SDKs, combined with atomic `counters` IDs and an in-memory promise queue `serialize(operation)` in `backend/reports-mongo.mjs`.
- **Why it was chosen:** Keeps `node_modules` minimal (2 dependencies) and avoids race conditions during duplicate report detection, evidence deduplication, and `likeCount` recalculation within a single Node.js process.
- **Trade-offs:** Base64 JSON upload payloads (`POST /api/reports` up to 72 MB HTTP / 50 MB binary) incur ~33% encoding overhead, and `serialize()` assumes a single backend server instance.

### 4.6 Authentication, Authorization & Hardened GPS Provenance
- **What was chosen:** Google OAuth ID Token flow (`POST /api/community/account/google`) bound to an `HttpOnly; SameSite=Strict` nonce cookie (`ebfk_google_nonce`), issuing 24h opaque session tokens stored as SHA-256 digests in MongoDB `sessions`. On media inspection (`backend/report-verification.mjs`), both TIFF EXIF (chained IFDs, `SHORT`/`LONG` GPS pointers, signed/unsigned rationals), Adobe XMP (`exif:GPSLatitude`/`GPSLongitude`), and MP4/MOV `©xyz` atoms are parsed while rejecting Null Island `(0,0)` coordinates.
- **Authorization Rules Implemented:**
  - Report submission, opinions, comments, confirmations, likes, and flagging require an active account (`401`).
  - Report submission, opinion posting, and commenting require completed `city` and `state` profile fields (`400`).
  - Local confirmations forbid self-confirmation (`accountId` and `reporter.email`) and enforce case-insensitive matching of `city` and `state` (`403`).
  - Deleting a `resolved` report requires `X-EBFK-Source: profile` (`403` from other pages).

### 4.7 Dual-Stage AI Screening, Concise Risk Explanations & UI Standardization
- **What was chosen:** Pre-publish synthetic screening (`DEEPSEEK_API_KEY`) runs synchronously (`18s` timeout), while hazard scoring (`REPORT_AI_ENABLED=1`) runs asynchronously via a 5-minute MongoDB lease queue (`processPendingRisk`) with a tightened `<20`-word prompt (`report-risk.mjs`) surfaced through a shared formatter (`window.getReportRiskInfo` in `navigation.js`) directly above descriptions across Explore, Leaderboard, and Profile. Deletion workflows use a unified themed `<dialog>` (`window.ebfkConfirm` + `window.ebfkShowToast` in `account.js`), and `dropdown.js` adds type-ahead search and disabled-state sync.

### 4.8 Inconsistencies Identified Between `README.md` and Actual Code
During the audit, the following discrepancies between `README.md` and actual source code were verified:
1. **Feed Page Size:** `README.md` states *"Explore reads six reports at a time"*, whereas `backend/reports-mongo.mjs` (`feed()`) sets `const pageSize = 3;`.
2. **Authentication for Reporting & Liking:** `README.md` describes *"browser likes"* and implies non-signed-in submission fallback, whereas `backend/server.mjs` strictly enforces authenticated sessions (`401`) on both `POST /api/reports` and `POST /api/reports/:id/like`.
3. **Leaderboard Scope:** `README.md` states *"Reports marked resolved are excluded"* from Leaderboard totals and ranks, whereas `leaderboard.html`, `leaderboard.js`, and `GET /api/ranking/resolved` display both **Top 100 problems by risk** and **Top 100 resolved by risk** (including both in regional summaries and topic counts).
4. **Photo & Video Preview Endpoints:** `README.md` documents JPEG/MP4/MOV checks and 4-photo/8 MB AI risk limits, but does not yet document `GET /api/maps-config`, `GOOGLE_MAPS_API_KEY` / `GOOGLE_MAPS_MAP_ID` / `GOOGLE_MAPS_3D`, `.vnv` / `/etc/secrets/` env loading, `XMP` GPS parsing, `POST /api/photo-location` MP4/MOV support, or the 32 MB per-photo synthetic screening limit.
5. **Undocumented Modules:** `README.md` does not document the Resolution Verification & Dispute workflow (`resolve.html`, `notification.html`, slide-over notification drawer), User Profile dashboard (`profile.html`), report flagging (`/api/reports/:id/flag`), or 3D Google Maps & Indian location normalization modules.

---

## 5. Features and Functional Implementation

### Module 1: Authentication, Sessions, Auto-Location & Profile Dashboard
| Feature | Details |
| :--- | :--- |
| **Google Sign-In & Auto-Travel Location Sync** | **Purpose:** Authenticate users passwordlessly and maintain accurate current city/state.<br>**User Capabilities:** Sign in with Google popup; profile city/state auto-detected on login (or when incomplete) and refreshed automatically if the user travels `>= 3 km` or changes GPS city (while preserving manual edits within `3 km`).<br>**Technical Implementation:** `account.js` + `india-locations.js` handle nonce/ID-token OAuth (`POST /api/community/account/google`), geolocation + 3-tier reverse geocoding (`Nominatim` -> `BigDataCloud` -> `Photon`), canonical normalization, and `POST /api/community/account/profile`.<br>**Files:** `frontend/js/account.js`, `frontend/js/india-locations.js`, `backend/community-mongo.mjs`<br>**Status:** **Fully Implemented** |
| **User Profile & Cascading Location Dashboard** | **Purpose:** Manage user identity/location and view personal reports, opinions, and resolved issues.<br>**User Capabilities:** View stats, switch between *My Reports*, *My Opinions*, and *My Resolved Issues*, edit name/avatar and select cascading Indian State -> City (or click *Detect Current Location*), see risk pills & risk reasons on active reports, resolve/edit/delete own reports via themed confirmation dialog.<br>**Technical Implementation:** `profile.js` loads `GET /api/user/me/activity`, strictly isolates cities per selected state via `EbfkLocations`, resizes uploaded avatars to 512px WebP on `<canvas>`, and posts to `/api/community/account/profile`. Deleted resolved reports pass `X-EBFK-Source: profile`.<br>**Files:** `frontend/profile.html`, `frontend/js/profile.js`, `frontend/js/india-locations.js`, `backend/server.mjs`, `backend/reports-mongo.mjs`<br>**Status:** **Partially Implemented / Hybrid Quirks** *(Note: The previous `sessionStorage` vs `localStorage` lookup mismatch is now FIXED; however: 1. Custom base64 avatars saved to MongoDB are hidden on public report/opinion cards because `reports-mongo.mjs` & `community-mongo.mjs` only expose `https://` photo URLs publicly; 2. `#profile-photo` handler in `account.js` only saves to `localStorage`; 3. Unauthenticated visits to `profile.html` render hardcoded Patna sample data instead of an auth prompt).* |
| **Email/Password Login** | **Purpose:** Authenticate non-Google password accounts.<br>**Technical Implementation:** `POST /api/community/account/login` verifies `scrypt` hash + `timingSafeEqual`.<br>**Files:** `backend/community-mongo.mjs`<br>**Status:** **Backend-Only / Unused** *(No signup endpoint or UI login form exists).* |

### Module 2: Civic Issue Reporting, 3D Mapping & Geolocation
| Feature | Details |
| :--- | :--- |
| **Interactive Issue Report Form** | **Purpose:** Allow signed-in citizens with complete profiles to report civic problems.<br>**User Capabilities:** Select category (8 choices mapped to canonical categories), write title (100 chars) & description (500 chars), add tags, attach up to 10 photos/videos (max 50 MB total) via upload or camera capture, submit via `report.html` or embedded `<iframe>` popup (`script.js`).<br>**Technical Implementation:** `report.js` reads files via `FileReader` as base64, posts JSON to `POST /api/reports`, notifies parent window via `postMessage` (`ebfk-report-published`) when embedded.<br>**Files:** `frontend/report.html`, `frontend/js/report.js`, `frontend/js/script.js`, `backend/server.mjs`<br>**Status:** **Fully Implemented** |
| **Live 3D Google Maps / Leaflet Picker & Progressive Sub-Place Search** | **Purpose:** Accurately pinpoint problem coordinates and reverse-lookup street/town/city/state.<br>**User Capabilities:** Auto-detects live GPS position on open (or centers on profile city), drag/click 3D Google Map pin (with 3D tilt, 45° rotation, Sat/Map, 3D Earth HUD) or fallback Leaflet/OSM map pin (with arrow-key support), or search Indian streets, towns, stations, hospitals, and neighborhoods with progressive autocomplete.<br>**Technical Implementation:** `google-maps-3d.js` mounts Maps JS SDK `v=beta` (falling back to Leaflet), `report.js` queries Nominatim + Photon concurrently and enriches via 4s-capped Overpass API (`overpass-api.de`), normalizing city/state through `EbfkLocations`. High-accuracy fixes (`< 5 km`) also sync travel location (`maybeSyncProfileFromCoords`).<br>**Files:** `frontend/js/google-maps-3d.js`, `frontend/js/report.js`, `frontend/js/india-locations.js`, `backend/server.mjs` (`/api/maps-config`)<br>**Status:** **Fully Implemented** |

### Module 3: Automated Evidence Verification, Deduplication & AI Risk Assessment
| Feature | Details |
| :--- | :--- |
| **Hardened GPS Metadata Verification** | **Purpose:** Check whether attached photos or videos were captured near the pinned location.<br>**User Capabilities:** Automatic live preview for JPEG photos and MP4/MOV videos via `POST /api/photo-location`; clear explanatory note when mobile pickers/WhatsApp strip EXIF; final verification badge on submission.<br>**Technical Implementation:** `attachmentGps()` parses JPEG `APP1` TIFF GPS IFDs (walking up to 3 IFDs, `SHORT`/`LONG` pointers, signed/unsigned rationals), Adobe XMP (`exif:GPSLatitude`/`GPSLongitude`), and MP4/MOV `©xyz` ISO 6709 atoms, rejecting `(0,0)`. `verifyReportLocation()` computes Haversine distances (`<= 150 m`).<br>**Files:** `backend/report-verification.mjs`, `backend/server.mjs`, `frontend/js/report.js`<br>**Status:** **Fully Implemented** |
| **Spatial & Hash Duplicate Merging** | **Purpose:** Consolidate identical reports of the same incident.<br>**User Capabilities:** Receives merge notification and direct link to combined report.<br>**Technical Implementation:** `reports-mongo.mjs` `save()` queries open reports matching `category`, `coordinates.lat` within `±0.002°`, and overlapping SHA-256 `evidence.hash`, verifies `<= 150` m planar distance, increments `reportCount`, appends unique hashes (up to 20 items), and calls `recordMergeNotification()`.<br>**Files:** `backend/reports-mongo.mjs`, `backend/community-mongo.mjs`, `backend/server.mjs`<br>**Status:** **Fully Implemented** |
| **AI Synthetic Image Screening** | **Purpose:** Block likely AI-generated imagery prior to publication.<br>**Technical Implementation:** Active whenever `DEEPSEEK_API_KEY` is configured (`server.mjs`). Restricts submissions to image MIME types (`<=32 MB` each), sends unique SHA-256 images to DeepSeek (`hasSyntheticImageIndicators`), blocks with `422` if `verdict === 'likely_synthetic'` or `503` on check failure.<br>**Files:** `backend/server.mjs`, `backend/report-vision.mjs`<br>**Status:** **Fully Implemented** *(Conditional on `DEEPSEEK_API_KEY`; not verified at runtime locally).* |
| **Async AI Visual Risk Scoring & Risk Explanation Banner** | **Purpose:** Prioritize dangerous hazards and explain severity transparently to users.<br>**Technical Implementation:** Active when `REPORT_AI_ENABLED=1` and `DEEPSEEK_API_KEY` are set. `processPendingRisk` leases due reports (`5 min` lease), sends up to 4 photos (`<=8 MB`) to DeepSeek (`assessReportRisk` prompting a 1-sentence reason under 20 words + `0–10` score), caches via `inputKey`, retries failures in 1h, and re-checks `<10 days` old reports every 24h. `window.getReportRiskInfo()` formats risk level, score, pending status, and concise reason into `.report-risk-note` boxes above descriptions in Explore, Leaderboard, and Profile.<br>**Files:** `backend/server.mjs`, `backend/report-risk.mjs`, `backend/report-vision.mjs`, `backend/reports-mongo.mjs`, `frontend/js/navigation.js`<br>**Status:** **Fully Implemented** *(AI inference conditional on env vars; UI rendering with tier fallbacks active).* |

### Module 4: Community Feed & Engagement (`City Problem`)
| Feature | Details |
| :--- | :--- |
| **Cursor Feed, Filtering, 3D Map & Media Viewer** | **Purpose:** Browse open civic issues sorted by severity, verification, and recency.<br>**User Capabilities:** Infinite scroll / *Load More*, filter by State & City, read AI risk reasons above descriptions, inspect multi-photo carousel or full-size photo modal, view 3D Google Maps / 3D Earth location modal (with `<iframe>` fallback), share post link.<br>**Technical Implementation:** Fetches `GET /api/feed` (3 items/page), renders DOM cards in `explore.js`, supports direct deep-linking via `#report-<id>` (`GET /api/reports/:id`), uses `EbfkGoogleMaps.mountViewerMap()` inside `#explore-map-3d`.<br>**Files:** `frontend/explore.html`, `frontend/city-problems.html`, `frontend/js/explore.js`, `frontend/js/google-maps-3d.js`, `backend/reports-mongo.mjs`<br>**Status:** **Fully Implemented** *(Note: `city-problems.html` is a near-duplicate HTML page without the report popup button).* |
| **Likes, Local Confirmations, Edit, Delete & Flag** | **Purpose:** Engage with, corroborate, maintain, or moderate reports.<br>**User Capabilities:** Toggle heart likes (`POST /api/reports/:id/like`), confirm local issues (`POST /api/community/confirmations`, 3 confirmations grant `Verified · Community`), report posts (`POST /api/reports/:id/flag`), and owners can resolve, edit (`PATCH`), or delete (`DELETE` with `ebfkConfirm` modal).<br>**Technical Implementation:** Optimistic UI updates backed by MongoDB collections (`reportLikes`, `confirmations`, `reportFlags`).<br>**Files:** `frontend/js/explore.js`, `frontend/js/resolve-modal.js`, `backend/server.mjs`, `backend/reports-mongo.mjs`, `backend/community-mongo.mjs`<br>**Status:** **Partially Implemented (Like Persistence Bug)** *(Mutations work, but `GET /api/feed`, `GET /api/reports/:id`, and `GET /api/user/me/activity` check the unset `ebfk_visitor` cookie instead of `account._id` when computing `liked`, causing liked state to reset to `false` on page reload. Additionally, `reportFlags` has no review/moderation UI).* |

### Module 5: Critical Problems Leaderboard
| Feature | Details |
| :--- | :--- |
| **Dual Open/Resolved Risk Leaderboard, Regional Normalization & 3D Map** | **Purpose:** Surface the highest-severity open and resolved civic problems by area and category.<br>**User Capabilities:** Switch between *My City*, *My State*, and *All Reports*, filter by canonical state/city/category, view state/city critical breakdowns (with mismatched state-city pairs isolated out), view category topic counts, preview risk snippets in list rows, inspect top 100 open vs. top 100 resolved issues, open problem details modal (with AI risk note above description, before/after comparison, slideshow, 3D Google Maps modal).<br>**Technical Implementation:** Fetches `GET /api/ranking/reports` and `GET /api/ranking/resolved`, normalizes regions via `EbfkLocations`, computes weighted score `score * 8 + 20 * (likes / (likes + 20))`, sorts by `riskScore` tier then weighted score then recency.<br>**Files:** `frontend/leaderboard.html`, `frontend/js/leaderboard.js`, `frontend/js/india-locations.js`, `frontend/js/google-maps-3d.js`, `backend/reports-mongo.mjs`<br>**Status:** **Fully Implemented** |

### Module 6: Issue Resolution, Community Verification & Dispute Lifecycle
| Feature | Details |
| :--- | :--- |
| **Mark Issue Resolved with Proof** | **Purpose:** Require verifiable "After" photographic evidence and authority metadata before closing a report.<br>**User Capabilities:** Report owner opens *Mark as Resolved* modal, uploads/drops "After" image (client-compressed via `<canvas>` to max 1600px), enters authority name (`solvedBy`), resolution date, and remarks.<br>**Technical Implementation:** `resolve-modal.js` posts to `POST /api/reports/:id/resolve`, saves proof photo via `saveMediaFile()`, sets `status: 'resolved'`, clears `disputedResolution`, and creates `issue-resolved-verify` notifications for all local confirmers.<br>**Files:** `frontend/js/resolve-modal.js`, `backend/server.mjs`, `backend/reports-mongo.mjs`<br>**Status:** **Fully Implemented** |
| **Public Resolved Feed** | **Purpose:** Showcase verified resolved issues with before/after comparison.<br>**User Capabilities:** Filter by City (including dynamically synced *My City*) and Timeframe (*All Time*, *This Month*, *This Week*), inspect side-by-side detail modal.<br>**Technical Implementation:** `resolve.js` queries `GET /api/resolved-feed` and syncs *My City* via `sessionStorage`/`localStorage` + `ebfk-account-change`.<br>**Files:** `frontend/resolve.html`, `frontend/js/resolve.js`, `backend/reports-mongo.mjs`<br>**Status:** **Partially Implemented (Mock Fallback)** *(Falls back to 3 hardcoded `fallbackResolvedReports` when DB returns 0 resolved items).* |
| **Community Resolution Audit & Dispute Reopening** | **Purpose:** Prevent premature or false issue closures.<br>**User Capabilities:** Local confirmers receive verification requests with Before/After thumbnails and click **Yes, Resolved** or **Refuse (Proof)** (requiring remarks + proof photo). Disputing automatically reopens the report.<br>**Technical Implementation:** `POST /api/community/notifications/:id/response` saves dispute proof via `saveMediaDataUrl()`, calls `recordResolutionResponse()` which sets `status: 'open'`, moves `resolvedData` to `lastResolvedData`, records `disputedResolution`, marks sibling pending notifications `'reopened'`, and notifies the original reporter (`resolution-disputed`).<br>**Files:** `frontend/js/account.js`, `frontend/notification.html`, `frontend/js/notification.js`, `backend/community-mongo.mjs`, `backend/reports-mongo.mjs`<br>**Status:** **Fully Implemented** *(Note: `notification.html` also shows a `mockNotifications` sample when viewed logged-out).* |

### Module 7: Community Opinions & Discussions
| Feature | Details |
| :--- | :--- |
| **City-Linked Opinions, Engagement & Comments** | **Purpose:** Enable citizens to propose solutions linked to their city's top 10 active reports.<br>**User Capabilities:** Search opinions, filter by category/dynamic user location (`My City`/`My State`/`All India`)/sort, switch tabs (*Feed*, *Trending*, *My Opinions*, *Saved*), compose opinion linked to `/api/city-topics`, edit/delete (via `ebfkConfirm`) own opinions, support/bookmark/comment.<br>**Technical Implementation:** Hybrid architecture in `opinion.js`: integrates with `/api/community/opinions` (GET/POST/PATCH/DELETE), `/support`, `/bookmark`, and `/comments` (top-level only), while maintaining parallel `localStorage` state (`ebfk-public:opinions`, `SEED_OPINIONS`).<br>**Files:** `frontend/opinion.html`, `frontend/js/opinion.js`, `backend/community-mongo.mjs`<br>**Status:** **Partially Implemented / Hybrid** *(Note: City/state filtering now uses dynamic `getUserCommunityCity()`/`getUserCommunityState()` instead of hardcoded Patna/Bihar; however: 1. 5 hardcoded Patna `SEED_OPINIONS` are still prepended/merged from `localStorage` into the live feed; 2. Nested comment replies only save to `localStorage` and ignore backend `parentId` API; 3. Backend `POST /api/community/opinions/:id/flag` is never called—flagging only writes to `localStorage`).* |

### Module 8: Real-Time Updates & Notification Center
| Feature | Details |
| :--- | :--- |
| **Slide-Over Notification Drawer & Audio Chime** | **Purpose:** Alert signed-in users immediately of likes, comments, confirmations, merges, and resolution verification requests.<br>**User Capabilities:** Red unread badge on header bell, Web Audio API two-tone chime (`880 Hz` / `1174.66 Hz`) on newly arrived notifications, slide-over drawer with *All* / *Verifications* tabs and inline verify/dispute controls, plus standalone `notification.html` page.<br>**Technical Implementation:** `account.js` subscribes to `EventSource('/api/events')` + 25s polling, fetches `GET /api/community/notifications`, marks read via `POST /api/community/notifications/read`.<br>**Files:** `frontend/js/account.js`, `frontend/notification.html`, `frontend/js/notification.js`, `backend/server.mjs`, `backend/community-mongo.mjs`<br>**Status:** **Fully Implemented** |

### Module 9: Dormant / Unused Components
| Component | Files | Status & Evidence |
| :--- | :--- | :--- |
| **Community Polls** | `backend/community-mongo.mjs` (`/api/community/polls`, `/vote`), `opinion.js` (`getPolls`, `votePoll`) | **Backend-Only / Removed from UI** (`opinion.html` HTML comment explicitly notes `"Polls removed"`). |
| **Community Suggestions** | `backend/community-mongo.mjs` (`/api/community/suggestions`), `script.js` (`#suggestion-form`) | **Backend-Only / Unused in UI** (`[data-suggest]` navigates to `opinion.html`; `#suggestion-dialog` does not exist in HTML). |
| **Vercel Serverless Adapter** | `api/index.mjs` | **Unused** (`vercel.json` proxies `/api/*` directly to Render instead of `api/index.mjs`). |

---

## 6. Limitations

All limitations below are derived strictly from source-code audit and configuration inspection as of commit `ff1f868`:

1. **Single-Process In-Memory State (Scalability & Proxy IP):**
   - `rateWindows` (`backend/server.mjs`) is an in-memory `Map` keyed by `req.socket.remoteAddress`. Behind Vercel's rewrite proxy (`vercel.json`) or Render's load balancer, `req.socket.remoteAddress` reflects the proxy/edge IP rather than the client IP (no `X-Forwarded-For` parsing is implemented), causing proxied users sharing a proxy IP to share a single rate-limit bucket.
   - `streams` (`Set` of active SSE responses) and the `serialize()` write queue (`backend/reports-mongo.mjs`) exist strictly in single-process memory, preventing horizontal scaling across multiple Node.js instances without external pub/sub and distributed locking.
2. **Report "Liked" State Resets Across Page Loads:**
   - `POST /api/reports/:id/like` records `{ reportId, visitor: String(account._id) }` in `reportLikes`, while read routes (`/api/feed`, `/api/reports/:id`, `/api/reports`, `/api/ranking/*`, `/api/user/me/activity`) pass `reportVisitor(req)` (which reads an `ebfk_visitor` cookie that is never set anywhere in the frontend or backend). Consequently, `record.liked` evaluates to `false` on fresh feed/profile fetches (except immediately after `PATCH /api/reports/:id`).
3. **Hybrid Mock Data & Local-Only Features in `opinion.js`, `resolve.js`, and `profile.js`:**
   - `opinion.js` still injects 5 hardcoded Patna `SEED_OPINIONS` into `localStorage` and merges them with MongoDB results; nested comment replies (`replyForm`) and opinion flagging (`reportForm`) only mutate `localStorage` and omit calls to the implemented backend `parentId` comment and `/flag` endpoints.
   - `resolve.js` injects 3 hardcoded fallback resolved reports whenever the database contains zero resolved reports matching the filter.
   - `profile.js` renders hardcoded Patna sample data if `/api/user/me/activity` fails or returns `401` (unauthenticated).
4. **Vercel Proxy vs. SSE Behavior:**
   - While `script.js` explicitly avoids opening `EventSource('/api/events')` on `*.vercel.app` domains, `account.js` and `opinion.js` open `EventSource('/api/events')` unconditionally. Long-lived SSE connections through Vercel's rewrite proxy may hit proxy idle/execution timeouts and trigger repeated reconnect cycles alongside the polling fallbacks.
5. **Base64-over-JSON Media Transport Overhead:**
   - Report attachments (up to 50 MB binary -> 72 MB HTTP limit), resolution proof photos (15 MB), and dispute proof photos are encoded as base64 strings inside JSON payloads rather than `multipart/form-data` streams or direct signed Cloudinary uploads, increasing memory consumption and bandwidth by ~33% on the Node.js server.
6. **Public Profile Avatar Visibility Split:**
   - Custom photos uploaded via `profile.html` are stored as base64 `data:image/webp` URIs in `accounts.photo`, but `reports-mongo.mjs` and `community-mongo.mjs` filter public `author.photo` / `authorAvatar` fields with `.startsWith('https://')`, so custom avatars do not display on public report/opinion cards (unlike Google `https://` avatars). Meanwhile, `#profile-photo` in `account.js` (`profile-dialog`) only saves locally to `localStorage`.
7. **Security, Key Exposure & Moderation Gaps:**
   - `GET /api/maps-config` exposes the configured Google Maps API key to clients (necessary for browser Maps JS SDK, so strict HTTP referrer restrictions must be configured in Google Cloud Console); additionally, the broad regex scan in `server.mjs#L226-L232` automatically treats any env var matching `/(?:MAP|GOOGLE)/i` with an `AIza...` value (other than excluded prefixes) as a public Maps key if explicit keys are unset.
   - No moderator/admin interface or review endpoint exists for `reportFlags` or flagged `opinionActions`.
   - Several mutating endpoints (`DELETE /api/reports/:id`, `DELETE /api/community/opinions/:id`) do not require a custom request header or JSON `Content-Type`, relying primarily on `SameSite=Strict` session cookies for CSRF protection.
   - HTML templates assembled via string interpolation in `resolve.js`, `resolve-modal.js`, `opinion.js`, and `notification.js` rely on manual `escapeHtml()`/`escapeAttr()` discipline; `openResolutionModal()` in `resolve-modal.js` interpolates `report.title`/`location`/`category` without escaping.
8. **External API & Runtime Constraints:**
   - Location search and reverse geocoding depend on public rate-limited Nominatim, Photon, Overpass, and BigDataCloud endpoints directly from the browser without server-side caching.
   - When `DEEPSEEK_API_KEY` is configured, `POST /api/reports` blocks video uploads entirely (`422`) and fails closed (`503`) if DeepSeek synthetic screening times out (`18s`) or errors.
   - `package.json` specifies `engines.node: ">=24"`. (During this audit, `node --check` passed on all `.mjs` files under Node `v22.18.0`, and no live database/API execution or automated test suite exists in the repository to verify runtime behavior end-to-end.)

---

## 7. Potential Future Implementations

### 7.1 Short-Term Enhancements (Bug Fixes & Consistency)
1. **Fix Report `liked` State Persistence on Read Endpoints:**
   - *Problem Addressed:* `liked` flag returns `false` on reload due to unused `ebfk_visitor` cookie.
   - *Expected Benefit:* Accurate heart-state persistence across sessions and reloads.
   - *Technical Approach:* In `backend/server.mjs` and `reports-mongo.mjs` (`expose()`), resolve `visitor` from `String(account._id)` whenever `accountForRequest(req, db)` returns an authenticated user, and remove dead `ebfk_visitor` cookie parsing.
2. **Wire Nested Replies, Opinion Flags & Gate `SEED_OPINIONS` in `opinion.js`:**
   - *Problem Addressed:* Replies and flags stay in `localStorage`, and Patna mock `SEED_OPINIONS` merge into the live production feed.
   - *Expected Benefit:* Multi-user threaded replies, functional backend moderation flags, and clean real-data opinion streams.
   - *Technical Approach:* Pass `parentId` to `POST /api/community/opinions/:id/comments`, reconstruct parent-child threads when mapping `GET` comments, call `POST /api/community/opinions/:id/flag` on form submit, and restrict `SEED_OPINIONS` to `file:` / offline demo mode.
3. **Harden Template Escaping & Gate Unauthenticated Profile View:**
   - *Problem Addressed:* `openResolutionModal()` interpolates unescaped report strings, and `profile.html` shows demo data when `401`.
   - *Technical Approach:* Escape all interpolated fields or build DOM nodes with `.textContent`, prompt sign-in on `profile.html` when unauthenticated, and remove heuristic `process.env` regex scanning in `/api/maps-config` in favor of explicit keys only.

### 7.2 Medium-Term Enhancements (Scalability, Media & Moderation)
1. **Direct Signed Cloudinary Uploads & Multipart Streaming:**
   - *Problem Addressed:* Base64 JSON payloads up to 72 MB exhaust server memory and proxy limits.
   - *Expected Benefit:* Faster mobile uploads, lower backend RAM usage, and clean handling of large video evidence.
   - *Technical Approach:* Issue short-lived signed Cloudinary upload parameters from a new `GET /api/media/signature` endpoint, upload directly from browser to Cloudinary, and submit resulting asset IDs/hashes to `POST /api/reports`.
2. **Proxy-Aware & Distributed Rate Limiting + Redis SSE Pub/Sub:**
   - *Problem Addressed:* In-memory `rateWindows`, `streams`, and `serialize()` prevent multi-instance scaling and distort client IP limits behind Vercel/Render.
   - *Expected Benefit:* Accurate per-client rate limiting and horizontal scaling across multiple backend workers.
   - *Technical Approach:* Parse trusted `X-Forwarded-For` headers from Render edge, back rate limits with Redis/Upstash or MongoDB TTL counters, and broadcast SSE updates across instances via Redis Pub/Sub.
3. **Moderation Dashboard & Flag Triage Workflow:**
   - *Problem Addressed:* `reportFlags` and flagged `opinionActions` are collected in MongoDB with no review UI.
   - *Expected Benefit:* Actionable spam/abuse governance before public launch.
   - *Technical Approach:* Add role field (`role: 'moderator'`) on `accounts`, gated `/api/moderation/*` endpoints, and a dedicated moderation view to hide/restore flagged content.

### 7.3 Long-Term Development Possibilities
1. **Municipal Authority Portal & External Webhook Integrations:**
   - *Problem Addressed:* Currently, only the original citizen reporter can mark an issue as resolved; civic departments have no direct workflow.
   - *Expected Benefit:* Official SLA tracking, department assignment, and automated authority status updates while preserving citizen dispute audits.
   - *Technical Approach:* Introduce verified municipal organization accounts, ward-level geospatial polygons (`GeoJSON` `2dsphere` index in MongoDB), and webhook/email dispatch on high/critical risk escalation.
2. **Automated Testing, CI Pipeline & Content Security Policy (CSP):**
   - *Problem Addressed:* Zero automated tests or CI checks currently exist to catch regressions.
   - *Expected Benefit:* Reliable refactoring and stronger XSS/CSRF defense-in-depth.
   - *Technical Approach:* Add Node.js built-in `node:test` integration/unit suites (e.g., testing `report-verification.mjs`, `report-risk.mjs`, `india-locations.js`, and HTTP handlers) plus strict `Content-Security-Policy` headers.

---

## 8. Relevant Source Code and Project Files

### 8.1 Concise Directory Structure

```text
EBFK-PUBLIC-main/
├── api/
│   └── index.mjs                      # Legacy/unused Vercel serverless wrapper for handleRequest
├── backend/
│   ├── cloudinary-media.mjs           # Cloudinary REST API upload/read/destroy client
│   ├── community-mongo.mjs            # Auth, sessions, opinions, comments, polls, confirmations, notifications
│   ├── database-health.mjs            # MongoDB error classifier for /api/health
│   ├── render.deepseek.env.example    # Sample DeepSeek env configuration for Render
│   ├── report-risk.mjs                # Hazard scoring prompt (<20 word reason) & 0–10 -> risk tier mapper
│   ├── report-verification.mjs        # Hardened JPEG EXIF/XMP & MP4/MOV GPS parser + 150m check
│   ├── report-vision.mjs              # DeepSeek Vision REST client (risk + synthetic screening)
│   ├── reports-mongo.mjs              # Reports store, GridFS fallback, merges, likes, resolve, AI lease queue
│   └── server.mjs                     # Main Node.js HTTP router, env/secret loader, /api/maps-config, rate limiter, SSE
├── frontend/
│   ├── assets/images/                 # Logos (.webp/.png), hero phone art, fallback images, favicon
│   ├── css/                           # 9 modular stylesheets (styles.css + page-specific stylesheets)
│   ├── js/                            # 14 vanilla JS modules (page controllers, 3D Maps, India geo, shared UI)
│   ├── city-problems.html             # Duplicate explore view without report CTA button
│   ├── explore.html                   # Community Feed ("City Problem") with 3D map modal
│   ├── index.html                     # Landing page with hero, benefits, and category links
│   ├── leaderboard.html               # Critical Problems & Resolved Leaderboard dashboard with risk notes & 3D map
│   ├── notification.html              # Full-page notifications & resolution dispute verification view
│   ├── opinion.html                   # Community Opinions feed, filters, composer, edit/flag dialogs
│   ├── profile.html                   # User Profile, activity stats, cascading State/City edit modal & risk pills
│   ├── report.html                    # Issue submission form with 3D Google Maps / Leaflet & media uploader
│   └── resolve.html                   # Public Verified Resolutions ("Before & After") feed
├── .gitignore                         # Ignores .data/, node_modules/, .env, .env.local, .vnv
├── package.json                       # Project metadata, Node >=24 engine, 2 runtime dependencies
├── package-lock.json                  # Dependency lockfile
├── README.md                          # Project setup & architectural notes
├── TECHNICAL_DOCUMENTATION.md         # Markdown technical documentation deliverable
├── TECHNICAL_DOCUMENTATION.txt        # Plain-text technical documentation deliverable
└── vercel.json                        # Static frontend build rules & /api/* proxy to Render
```

### 8.2 Curated Source Code Reference

| Exact File Path | Responsibility | Key Symbols / Functions / Routes | Supported Feature / Component | Relevance |
| :--- | :--- | :--- | :--- | :--- |
| `backend/server.mjs` | Primary HTTP server, `.env`/`.vnv`/secret loader, `/api/maps-config`, rate limiter, SSE hub, static server, AI scheduler. | `loadLocalEnvFiles()`, `handleRequest()`, `permitsRequest()`, `saveReport()`, `processPendingRisk()`, `notifyReportChange()`, `reportVisitor()` | Core API Gateway, Maps Config, Reports, Media Streaming, SSE | Entry point for understanding every HTTP route, env loading, security check, and background worker. |
| `backend/reports-mongo.mjs` | MongoDB report CRUD, GridFS/Cloudinary media persistence, duplicate merge, AI leases, activity queries. | `getReportStore()`, `save()`, `feed()`, `manageFull()`, `resolveReport()`, `recordResolutionResponse()`, `claimRisk()`, `saveRisk()`, `toggleLike()` | Reports, Feed, Leaderboard Data, Resolution & Dispute Persistence | Houses core report business logic, spatial merging, and MongoDB indexing. |
| `backend/community-mongo.mjs` | MongoDB connection pool, Google OAuth, session tokens, opinions, comments, confirmations, notifications. | `communityStore()`, `handleCommunity()`, `accountForRequest()`, `recordMergeNotification()`, `readBody()` | Auth/Sessions, Opinions, Confirmations, Notifications | Governs user identity, session security, and all `/api/community/*` routes. |
| `backend/report-verification.mjs` | Hardened binary EXIF/XMP/QuickTime GPS extraction and spatial verification. | `attachmentGps()`, `tiffGps()`, `tiffGpsFromPointer()`, `xmpGps()`, `parseXmpCoord()`, `verifyReportLocation()` | GPS Provenance Verification | Implements dependency-free JPEG EXIF/XMP & MP4/MOV `©xyz` parsing and Haversine check. |
| `backend/report-vision.mjs` | DeepSeek Vision API HTTP wrapper. | `analyzeReportImages()`, `hasSyntheticImageIndicators()` | AI Synthetic Screening & Visual Risk | Defines exact prompts, JSON response format, and failure guards. |
| `backend/report-risk.mjs` | Risk scoring rubric (concise <20-word explanation) and tier mapping. | `assessReportRisk()`, `riskLevels` | Visual Hazard Scoring | Maps integer `0–10` AI score to `Critical`/`High`/`Medium`/`Low`/`Unrated`. |
| `backend/cloudinary-media.mjs` | Cloudinary REST upload, read, and delete client. | `cloudinaryStorage()` | Cloud Image Storage & Delivery | Shows how `CLOUDINARY_URL` is parsed and delivery URLs are validated. |
| `backend/database-health.mjs` | MongoDB connection/query error classifier. | `describeDatabaseFailure()` | Health Diagnostics (`/api/health`) | Maps driver errors to safe machine-readable status codes without leaking credentials. |
| `frontend/js/google-maps-3d.js` | Dynamic Google Maps JS (`v=beta`) & Photorealistic 3D Earth (`maps3d`) loader & HUD controller. | `window.EbfkGoogleMaps`, `loadConfig()`, `ensureSdk()`, `mountPickerMap()`, `mountViewerMap()`, `create3DController()` | Live 3D Google Maps & 3D Earth | Powers 3D map picking/viewing across Report, Explore, and Leaderboard with automatic fallback. |
| `frontend/js/india-locations.js` | Canonical directory of India's 28 States & 8 UTs, typo/city aliases, 3-tier reverse geocoding, geolocation detector. | `window.EbfkLocations`, `STATES_AND_CITIES`, `resolveState()`, `resolveCity()`, `normalizeLocation()`, `reverseGeocode()`, `detectCurrentLocation()` | Location Normalization & Auto-Detect | Standardizes Indian state/city names across Profile, Account auto-sync, Report, and Leaderboard. |
| `frontend/js/account.js` | Google Sign-In UI, auto-location & travel sync (`>=3 km`), themed confirm/toast globals, notification drawer, dispute modal. | `requestCommunity()`, `detectAndSaveLocation()`, `maybeAutoRefreshTravelLocation()`, `ebfkConfirm()`, `ebfkShowToast()`, `openNotificationDrawer()` | Auth, Auto-Location, Global Modals & Notifications | Controls auth gating, travel location updates, confirm/toast UX, and slide-over notifications. |
| `frontend/js/report.js` | 3D Google Maps / Leaflet map pinning, concurrent Nominatim/Photon + Overpass sub-place search, auto-locate, live JPEG/MP4/MOV GPS preview, report submission. | `showReportMap()`, `initLeafletFallbackMap()`, `searchReportLocation()`, `fetchOverpassSubPlaces()`, `autoLocateReportOnOpen()`, `updatePhotoGps()` | Issue Reporting Workflow | Demonstrates progressive multi-provider Indian geocoding, dual map engines, and GPS feedback. |
| `frontend/js/explore.js` | Community Feed cursor loading, state/city filters, risk reason box, card actions, 3D map/photo dialogs. | `makeLiveCard()`, `loadExploreBatch()`, `openFlagReportDialog()`, `openLinkedReport()`, `showExploreMap()` | City Problem Feed | Core interactive feed controller with optimistic UI updates and 3D map modal. |
| `frontend/js/leaderboard.js` | Dual open/resolved risk leaderboard, state/city canonical isolation, 80/20 weighted scoring, risk snippets, 3D map/details modals. | `loadLeaderboard()`, `canonicalStateName()`, `cityBelongsToDifferentState()`, `weightedReportScore()`, `summarizeRankRegions()`, `showProblemDetails()` | Critical Problems Leaderboard | Implements exact ranking math, state-isolated city breakdowns, and 3D map/details modals. |
| `frontend/js/resolve-modal.js` | Reusable "Mark as Resolved" proof uploader and full "Edit Report" modal with canvas optimization. | `window.openResolutionModal()`, `window.openEditReportModal()` | Resolution Submission & Report Editing | Shared modal logic across `explore.js` and `profile.js`. |
| `frontend/js/resolve.js` | Public Resolved Issues feed, city/timeframe filters, `My City` dynamic sync, before/after detail dialog, mock fallback. | `loadResolvedFeed()`, `syncMyCityOption()`, `makeResolvedCard()`, `openDetailModal()` | Verified Resolutions Feed | Powers `resolve.html` and illustrates fallback sample data. |
| `frontend/js/opinion.js` | Hybrid backend + `localStorage` opinion feed, tabs, search/sort, dynamic location filtering, composer, edit modal, comments/replies. | `OpinionDataService`, `refreshSharedOpinions()`, `createOpinionCardElement()`, `loadAndRenderCityIssues()` | Community Opinions | Crucial for understanding where backend API vs. `localStorage` fallback is used. |
| `frontend/js/profile.js` | User dashboard stats, 3-tab activity lists, risk pills/notes, cascading State->City edit modal with auto-detect & avatar resizing. | `loadProfile()`, `populateStateDropdown()`, `populateCityDropdown()`, `renderReports()`, `renderOpinions()`, `renderResolved()` | User Profile & Activity Management | Manages personal open/resolved reports and cascading Indian location selection. |
| `frontend/js/notification.js` | Standalone notifications page controller and dispute proof modal. | `loadNotifications()`, `handleVerifyResolution()`, `openDisputeModal()` | Notification Center | Dedicated full-page alternative to `account.js`'s slide-over drawer. |
| `frontend/js/dropdown.js` | Progressive enhancement turning native `<select>` elements into accessible themed custom listboxes with type-ahead search. | `enhanceSelect()`, `syncDropdownFromSelect()`, `window.syncCustomDropdown()` | Global UI Controls | Explains how dynamic option updates, disabled state, and keyboard type-ahead stay synced. |
| `frontend/js/navigation.js` | Inline SVG icon injector, scrollable header nav, dialog backdrop closing, shared risk explanation formatter. | `window.renderIcons()`, `initializeNavigation()`, `window.getReportRiskInfo()` | Global Navigation, Iconography & Risk Formatting | Standardizes icons, modal backdrop closing, and concise risk labels/explanations. |
| `frontend/js/script.js` | Embedded report popup dialog, shared API fetch helpers, SSE/polling subscription, legacy redirects. | `setupReportPopup()`, `saveSharedReport()`, `subscribeToReports()`, `parseReportCoordinates()` | Cross-Page Utilities & Popups | Connects Home/Explore report triggers to `report.html` iframe and shared API helpers. |
| `vercel.json` | Vercel static build config and `/api/*` proxy rewrite to Render. | `builds`, `routes` | Production Deployment & Routing | Defines same-origin `/api/*` proxying to `https://ebfk-public.onrender.com`. |

---

## 9. System Architecture and Data Flow

### 9.1 High-Level Deployment & System Architecture

```mermaid
flowchart TB
  User["Citizen Browser (MPA: 9 HTML / 9 CSS / 14 JS Modules)"]

  subgraph Hosting["Production Routing (vercel.json)"]
    VercelStatic["Vercel Static CDN (frontend/*)"]
    VercelProxy["Vercel Rewrite Proxy (/api/*)"]
  end

  subgraph ExternalClient["Client-Side External Services"]
    GIS["Google Identity Services (gsi/client)"]
    GMaps3D["Google Maps JS v=beta & 3D Earth (google-maps-3d.js)"]
    LeafletCDN["Leaflet 1.9.4 + OSM Tiles (Fallback Picker)"]
    GeoAPIs["Nominatim, Photon, Overpass & BigDataCloud (india-locations.js)"]
  end

  subgraph Backend["Render Node.js Server (backend/server.mjs)"]
    Router["handleRequest() + Env Loader + Rate Limiter + SSE Hub"]
    Community["community-mongo.mjs (Auth, Opinions, Confirmations, Notifications)"]
    Reports["reports-mongo.mjs (Feed, Merges, Likes, Resolve, Leases)"]
    Verifier["report-verification.mjs (EXIF, XMP & MP4/MOV GPS)"]
    AIWorker["report-risk.mjs & report-vision.mjs (Background Worker + Screening)"]
    CloudClient["cloudinary-media.mjs"]
  end

  subgraph StorageAndAI["Persistence & Backend External APIs"]
    Mongo["MongoDB Atlas (15 Collections)"]
    GridFS["MongoDB GridFSBucket (reportMedia)"]
    Cloudinary["Cloudinary Image Storage (EBFK-PUBLIC)"]
    DeepSeek["DeepSeek Vision API (deepseek-flash)"]
  end

  User -->|Static pages & assets| VercelStatic
  User -->|Same-origin API & SSE| VercelProxy
  User -->|Popup OAuth| GIS
  User -->|3D Map / Fallback Embed| GMaps3D
  User -->|Fallback Map Picker| LeafletCDN
  User -->|Search, Sub-places & Reverse Geo| GeoAPIs

  VercelProxy -->|HTTPS proxy| Router
  Router --> Community
  Router --> Reports
  Router --> Verifier
  Router --> AIWorker

  Community --> Mongo
  Community -->|Verify ID token| GIS
  Reports --> Mongo
  Reports --> GridFS
  Reports --> CloudClient
  CloudClient -->|Upload / Delete / Read| Cloudinary
  AIWorker -->|Synthetic screening & hazard scoring| DeepSeek
  AIWorker -->|Lease & save risk scores| Reports
```

### 9.2 Report Submission, Screening, GPS Check & Merge Lifecycle

```mermaid
sequenceDiagram
  actor Citizen
  participant UI as "report.html / report.js / google-maps-3d.js"
  participant API as "server.mjs (POST /api/reports)"
  participant Auth as "community-mongo.mjs"
  participant DS as "DeepSeek Vision API"
  participant GPS as "report-verification.mjs"
  participant Store as "reports-mongo.mjs"
  participant Media as "Cloudinary / GridFS"

  Citizen->>UI: Pin 3D Google Map / Leaflet or search via Nominatim, Photon & Overpass
  Citizen->>UI: Attach up to 10 photos/videos
  UI->>API: POST /api/photo-location (JPEG or MP4/MOV GPS preview)
  API-->>UI: Return EXIF/XMP/QuickTime coordinates & 150m preview status
  Citizen->>UI: Submit report (base64 JSON <= 72 MB)
  UI->>API: POST /api/reports (with ebfk_session cookie)
  API->>Auth: accountForRequest() + check city/state
  alt Unauthenticated or incomplete profile
    API-->>UI: 401 / 400 error
  end
  alt DEEPSEEK_API_KEY configured
    API->>DS: Screen unique SHA-256 photos (reject videos / >32 MB)
    alt Synthetic indicators detected or API failure
      API-->>UI: 422 / 503 block publication
    end
  end
  API->>GPS: verifyReportLocation(coordinates, files) [<= 150m]
  API->>Store: save(record, files, assess)
  Store->>Media: Upload images to Cloudinary (fallback: GridFS)
  Store->>Store: Search open reports (same category, <=150m, matching SHA-256 hash)
  alt Duplicate match found
    Store->>Store: Increment reportCount, append new unique hashes (max 20)
    API->>Auth: recordMergeNotification()
  else New issue
    Store->>Store: Insert new report document in MongoDB
  end
  API->>UI: 201 Created {id, merged, verification}
  API-->>UI: Broadcast SSE "reports: updated" + trigger processPendingRisk()
```

### 9.3 Asynchronous AI Visual Risk Assessment State Flow

```mermaid
stateDiagram-v2
  [*] --> Review: "REPORT_AI_ENABLED != 1 or no DEEPSEEK_API_KEY (stays Unrated)"
  [*] --> Pending: "REPORT_AI_ENABLED == 1 and DEEPSEEK_API_KEY set"
  Pending --> Leased: "claimRisk() sets 5-min lease & leaseUntil"
  Leased --> Deferred: "SHA-256 inputKey matches previous assessment (nextAt = +24h)"
  Leased --> Assessed: "assessReportRisk() returns integer 0-10 & <20-word reason (nextAt = +24h, SSE notify)"
  Leased --> Review: "assessReportRisk() returns null or no supported photos (Unrated)"
  Leased --> RetryWait: "DeepSeek call or parse fails (retain previous risk, nextAt = +1h)"
  Deferred --> Leased: "Re-evaluated while createdAt < 10 days"
  Assessed --> Leased: "Re-evaluated while createdAt < 10 days"
  RetryWait --> Leased: "Retried after 1h cooldown"
  Assessed --> [*]: "Report resolved or > 10 days old"
```

### 9.4 Issue Resolution, Community Verification & Dispute Reopening

```mermaid
sequenceDiagram
  actor Owner as "Original Reporter"
  actor Confirmer as "Local Confirmer"
  participant API as "server.mjs & community-mongo.mjs"
  participant Store as "reports-mongo.mjs"
  participant DB as "MongoDB (reports & notifications)"

  Owner->>API: POST /api/reports/:id/resolve (solvedBy, remarks, afterPhoto)
  API->>Store: resolveReport() -> save afterPhoto, status='resolved'
  API->>DB: Find local confirmers in confirmations collection
  API->>DB: Insert 'issue-resolved-verify' notifications for confirmers
  API-->>Confirmer: Push SSE update / 25s poll (badge + Web Audio chime)

  alt Confirmer verifies fix
    Confirmer->>API: POST /api/community/notifications/:id/response {decision: 'verified'}
    API->>DB: Mark notification 'verified', record response, notify Owner ('resolution-verified')
  else Confirmer disputes fix with counter-proof
    Confirmer->>API: POST /api/community/notifications/:id/response {decision: 'disputed', remarks, proofPhoto}
    API->>Store: saveMediaDataUrl(proofPhoto) + recordResolutionResponse()
    Store->>DB: Revert status='open', move resolvedData->lastResolvedData, set disputedResolution
    API->>DB: Mark sibling pending verify notifications 'reopened'
    API->>DB: Insert 'resolution-disputed' notification for Owner
    API-->>Owner: SSE update prompts feeds & profile to reopen issue
  end
```

### 9.5 Core MongoDB Data Model (`ebfk_public`)

```mermaid
erDiagram
  ACCOUNTS ||--o{ SESSIONS : "authenticates"
  ACCOUNTS ||--o{ REPORTS : "submits"
  ACCOUNTS ||--o{ OPINIONS : "authors"
  ACCOUNTS ||--o{ CONFIRMATIONS : "verifies locally"
  ACCOUNTS ||--o{ NOTIFICATIONS : "receives"
  REPORTS ||--o{ REPORT_LIKES : "receives"
  REPORTS ||--o{ CONFIRMATIONS : "verified by"
  REPORTS ||--o{ REPORT_FLAGS : "flagged via"
  REPORTS ||--o{ OPINIONS : "discussed in"
  REPORTS }o--o{ REPORT_PHOTO_ASSETS : "links /api/media/:id"
  OPINIONS ||--o{ COMMENTS : "has threads"
  OPINIONS ||--o{ OPINION_ACTIONS : "support / bookmark / flag"
```

---

## 10. Conclusion

EBFK-PUBLIC demonstrates a cohesive, pragmatic civic-technology web application built without heavyweight frontend or backend frameworks. By pairing a standard HTML5/CSS3/vanilla-JavaScript multi-page interface with a custom Node.js HTTP server (`node:http`) and MongoDB/GridFS, the codebase implements end-to-end workflows for Google-authenticated reporting with automatic travel-aware location synchronization, a canonical 28-State/8-UT Indian geographic directory, live 3D Google Maps & Photorealistic 3D Earth with Leaflet/embed fallbacks, progressive Nominatim/Photon/Overpass sub-place search, hardened EXIF/XMP/QuickTime GPS verification, spatial and cryptographic duplicate merging, optional DeepSeek Vision synthetic-media screening and leased background risk scoring with concise user-facing explanations, a state-isolated weighted severity leaderboard, and a closed-loop resolution audit system where local witnesses can dispute and reopen unresolved closures with counter-evidence.

At commit `ff1f868`, the core reporting, authentication, location normalization, 3D mapping, GPS verification, leaderboard, and resolution-dispute pipelines are wired end-to-end across MongoDB and Vercel/Render, while a small set of remaining gaps persist—most notably the `ebfk_visitor` `liked` read mismatch on report feeds, `opinion.js` hybrid `localStorage` `SEED_OPINIONS`/replies/flags, fallback sample data in `resolve.js` and unauthenticated `profile.html`, unused backend poll/suggestion endpoints, and single-process rate-limiting/SSE state. Resolving those targeted items and adding automated tests provides a clear path from buildathon showcase to production rollout.
