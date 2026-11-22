# EBFK-PUBLIC

## Start the backend

Use Node.js 24 or newer. Install dependencies with `npm ci`. Set
`MONGODB_URI` in the server environment or the local `.env` file, optionally set
`MONGODB_DATABASE` (default `ebfk_public`), then run `npm start`.
The local server listens on 127.0.0.1:8080 by default. Check `/api/health`
to verify database readiness. Configure
`COMMUNITY_SECURE_COOKIE=1` when serving HTTPS behind a reverse proxy.

All server storage uses MongoDB. This starts with an empty database and
does not import or seed SQLite demo data. Reports and browser likes are
stored in MongoDB collections, with attachments in GridFS. Accounts,
sessions, opinions, comments, suggestions, and confirmations are separate
collections. Browser-only prototype data is not uploaded automatically.

## Reports

- Explore reads six reports at a time. Report, like, and risk changes are
  delivered as server-sent events.
- JPEG EXIF and supported MP4/MOV location metadata are compared against
  the reported location using a 150-metre threshold. A GPS match is not
  proof of authenticity. Original media metadata remains in attachments.
- Same-category reports with matching evidence within 150 metres merge
  into an existing report. Visually similar but different files do not
  auto-merge. The submitter gets the combined report link.
- Set `REPORT_AI_ENABLED=1` and `OPENAI_API_KEY` to enable optional visual
  risk assessment. `REPORT_AI_MODEL` defaults to `gpt-4.1-mini`. Up to four
  supported photos, each at most 8 MB, are sent per report. Without an
  assessment the report remains Unrated.
- Severity contributes 80% of the Leaderboard score. Browser likes
  contribute at most 20% and never outrank a higher severity tier.

The navbar's **Continue with Google** button signs in returning users and
creates an account for new users after Google verifies their identity. Set
`GOOGLE_CLIENT_ID` to a Google OAuth web client ID and register the deployed
origin under **Authorized JavaScript origins** for that client. For local
testing, register the exact local origin you use. The browser receives the
public client ID and the backend verifies Google ID tokens before issuing a
session. No client secret is needed for this popup flow.

Existing password accounts with the same email are not automatically linked
to a Google account. This setup is intended for a single server process.
A public launch still needs moderation, a deployment
health check, and distributed rate limiting if scaled beyond one process.

## Backend architecture

```mermaid
flowchart LR
  UI["Home, Report, Explore, Leaderboard and Opinion"] --> API["Node.js HTTP API"]
  API --> Accounts["Accounts and sessions"]
  API --> Community["Opinions, comments, suggestions, polls and confirmations"]
  API --> Reports["Reports, likes and notifications"]
  Accounts --> MongoDB
  Community --> MongoDB
  Reports --> MongoDB
  Reports --> GridFS["GridFS attachments"]
  Reports --> Checks["GPS comparison and duplicate matching"]
  GridFS --> Risk["Optional AI severity assessment"]
  Risk --> Reports
  Reports --> Events["Server-sent events"]
  Community --> Events
  Events --> UI
```

A submitted report is checked for GPS agreement and matching evidence before
it is saved. A merge updates the shared report and records a notification for
a signed-in submitter. The assessment worker can update severity after the post
is saved, and the live event prompts the feed and rankings to refresh.
