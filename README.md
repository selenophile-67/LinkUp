# LINKUP — Connect. Collaborate. Grow.

LINKUP is a full-stack professional networking platform built with React, Node.js, MongoDB and Socket.IO. It covers the complete lifecycle of a professional network: accounts and onboarding, rich profiles, a real-time social feed, connections and messaging, jobs and recruiting, company pages, groups, events, articles, search, saved collections, analytics, Premium (sandbox), an AI writing assistant, a resume builder and an admin console.

The product has its own branding and visual language (soft grey surfaces, brand blue accent, rounded cards, three-column desktop layout, mobile bottom navigation). No LinkedIn branding, logos or copyrighted assets are used.

---

## Table of contents

- [Feature highlights](#feature-highlights)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database and seed data](#database-and-seed-data)
- [Demo accounts](#demo-accounts)
- [API documentation](#api-documentation)
- [Realtime events](#realtime-events)
- [External integrations](#external-integrations)
- [Security and privacy](#security-and-privacy)
- [Scripts](#scripts)
- [Production deployment](#production-deployment)
- [Known limitations](#known-limitations)

---

## Feature highlights

### Accounts and profiles
- Email/password registration with a live password-strength meter, remember-me, email verification and password reset. Google OAuth is an optional integration and is **not enabled in this build** (see [External integrations](#external-integrations)).
- Seven-step, skippable onboarding (photo, headline, location, experience, education, skills, interests).
- Profile sections: about, experience, education, certifications, projects, achievements, skills with endorsements, recommendations, open-to work, contact info, custom username (`/profile/:username`).
- Avatar and cover uploads, profile-completion score, profile views, share menu, view-as-public-profile, and a PDF résumé download.
- Profile visibility and field-level privacy settings; block/unblock users.

### Feed
- Text, image, video, document, poll, article, achievement, job and event posts.
- Composer with hashtags, `@mentions`, audience visibility and drafts.
- Six reactions (like, celebrate, support, love, insightful, funny), nested comments, reposts, bookmarks, share links, reports, edit/delete.
- Ranking modes: For You (relevance + recency + network + engagement), Recent, Following, Saved; cursor-style pagination.
- Trending hashtags sidebar and draft management.

### Network and messaging
- Connection requests with optional note, accept/reject/withdraw, remove connection, mutual-connection counts, suggestions scored by mutual connections, shared skills, industry and profile type.
- Follow users and companies; follower/following lists.
- Real-time 1:1 and group conversations with Socket.IO: typing indicators, online presence, unread badges, mute/archive, leave group, message notifications.

### Notifications
- Grouped inbox (All / Unread / Connections / Reactions / Comments / Messages / Jobs / Events), mark-one-read, mark-all-read, delete, infinite scroll.
- Notification preferences per category; real-time delivery over WebSockets.

### Jobs and recruiting
- Job search with keyword, location, workplace, employment type, experience level, industry, minimum salary, date posted, easy apply and sorting.
- Job detail pages with recruiter info, save, share, view/click tracking, related jobs and application status.
- Apply flow with résumé selection, cover letter, custom screening questions and duplicate/deadline/self-application checks; withdraw applications.
- Recruiter dashboard: totals, status breakdown, conversion rate, recent applicants, applicant pipeline with status history and candidate notifications.
- Company pages: admin-managed profile, employees, open jobs, company posts, follows, reviews and ratings, analytics (followers, jobs, applications, views, clicks, conversion).

### Community
- Groups with public/private visibility, join requests, member roles, group posts, pinning and moderation.
- Events with RSVP (going/interested), attendee lists and sidebar "upcoming" widget.
- Long-form articles with categories, hashtags, cover images, likes, bookmarks, comments and a "most read / my articles" view.

### Search, saved items and analytics
- Global search across people, posts, jobs, companies, groups and articles, plus type filters, suggestions and trending queries.
- Saved items and user-defined collections with move/rename/delete.
- Personal analytics (Recharts): profile views, impressions, engagement, follower/connection growth, reaction breakdown, audience industries/seniority/locations, top posts and per-post analytics.

### Premium, AI and admin
- Premium plans with a clearly labeled **sandbox** checkout — no real charge is made and no payment success is claimed beyond the sandbox confirmation.
- AI assistant for headlines, about sections, posts, connection notes, résumé summaries, skills, career advice and interview answers. Uses OpenAI when `OPENAI_API_KEY` is configured; otherwise returns clearly labeled local templates.
- Résumé builder with live preview, section toggles, accent color, PDF export (jsPDF) and attach-to-profile.
- Admin console: platform stats and charts, user search with role/status changes and deletion, report moderation (dismiss, remove content, suspend author), company verification/suspension, job status control, subscription overview and audit log. All admin endpoints require the `admin` role.

### UX and accessibility
- Responsive three-column desktop layout and mobile bottom navigation; keyboard-focusable controls, visible focus states, semantic headings and labels, ARIA labels on icon-only buttons.
- Loading skeletons, empty states, retry-able error states and toast feedback throughout.
- Light, professional design system built with Tailwind and Framer Motion.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 6, JSX, Tailwind CSS 3, Framer Motion, lucide-react |
| Routing/state | React Router 6, TanStack Query 5, Zustand |
| Charts/PDF | Recharts, jsPDF |
| Backend | Node.js, Express 4, Socket.IO 4 |
| Database | MongoDB with Mongoose 8 (embedded persistent MongoDB for local dev) |
| Auth | JWT in an HTTP-only cookie, bcryptjs |
| Validation | Zod |
| Uploads | Multer (local disk under `server/uploads`) |
| Email | Nodemailer (optional SMTP) |
| Security | Helmet, CORS allow-list, rate limiting, DOMPurify on rendered article HTML |

---

## Architecture

```
f806051b/
├── client/                      # Vite React SPA
│   ├── src/
│   │   ├── pages/               # Feed, Profile, Network, Messaging, Notifications,
│   │   │                        # Jobs, Recruiter, Companies, Groups, Events,
│   │   │                        # Articles, Search, Saved, Analytics, Premium,
│   │   │                        # AIAssistant, ResumeBuilder, Admin, Settings, Auth
│   │   ├── components/          # Layout, UI primitives, Social (PostCard, comments), etc.
│   │   ├── store/               # Zustand auth store (bootstrap/login/logout)
│   │   ├── lib/                 # api client, socket client, utilities
│   │   └── styles/
│   └── vite.config.js           # Dev server + /api, /uploads, /socket.io proxy
├── server/
│   ├── src/
│   │   ├── server.js            # Express app, route mounts, static SPA in production
│   │   ├── config/              # env loading, database connection
│   │   ├── models/              # User, Post, Social, Messaging, Career, Community, Misc, Notification
│   │   ├── controllers/         # One controller per domain
│   │   ├── routes/              # REST route modules under /api
│   │   ├── middleware/          # auth/roles, Zod validation, upload, error handling
│   │   ├── sockets/             # Socket.IO auth, presence, typing, conversation rooms
│   │   ├── utils/               # helpers, JWT/cookie, mailer, notifications
│   │   └── seed.js              # Destructive demo data seeder
│   ├── uploads/                 # Local uploaded files (seeded avatars/covers/résumés)
│   └── .data/                   # Embedded MongoDB files (created on first run)
├── .env.example
└── package.json                 # install:all / dev / seed / build / start scripts
```

The API follows a consistent envelope:

```json
{ "success": true, "data": {}, "meta": {} }
{ "success": false, "message": "Human-readable error", "errors": [] }
```

---

## Getting started

### Prerequisites
- Node.js 20+ (tested on Node 24)
- npm 10+
- Optional: a MongoDB 6+ instance (otherwise the embedded database is used)

### Install

```bash
npm run install:all
```

This installs the root tooling, the server and the client.

### Configure

```bash
cp .env.example .env
```

The server loads the root `.env` file. All values have safe development defaults; you can start without editing anything.

### Seed demo data

Stop the API first if it is running (the embedded MongoDB allows only one process to hold `server/.data`), then run:

```bash
npm run seed
```

> The seed script **clears the database** and recreates users, companies, jobs, posts, comments, reactions, connections, follows, conversations, messages, notifications, groups, events, articles, applications, saved items, reports, subscriptions and audit logs.

### Run

```bash
npm run dev
```

- API: <http://localhost:5000>
- Web app: <http://localhost:5173>
- Health: <http://localhost:5000/api/health>

Vite proxies `/api`, `/uploads` and `/socket.io` to the API, so cookies work on a single origin during development.

---

## Environment variables

All variables live in the root `.env` (see `.env.example`).

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Enables dev logging and non-secure cookies |
| `PORT` | `5000` | API port |
| `CLIENT_URL` | `http://localhost:5173` | CORS origin and links in emails |
| `JWT_SECRET` | dev-only fallback | JWT signing secret — **set a long random value in production** |
| `JWT_EXPIRES` | `7d` | Token lifetime (remember-me cookie extends to 30 days) |
| `MONGODB_URI` | empty | External MongoDB connection string; empty enables the embedded database |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | empty | SMTP for verification/reset mail. Missing values mean mail is not sent |
| `MAIL_FROM` | `LINKUP <no-reply@linkup.dev>` | Sender identity |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | empty | Reserved for Google OAuth; the token exchange is not enabled in this build |
| `OPENAI_API_KEY` | empty | Enables external AI generation. Empty = labeled local templates |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model used by the AI assistant |
| `UPLOAD_DIR` | `server/uploads` | Reserved for upload storage (local disk) |

Never commit a real `.env`. It is already listed in `.gitignore`.

---

## Database and seed data

### Embedded (default)
When `MONGODB_URI` is empty, the API starts `mongodb-memory-server` with a persistent `wiredTiger` store at `server/.data`. Data survives restarts and is ideal for local development. Only one process may use this directory at a time — stop the API before running the seeder.

### External MongoDB
Set a connection string:

```env
MONGODB_URI=mongodb+srv://user:pass@cluster/linkup
```

The embedded server is not started in this mode. Run `npm run seed` against the same database — the script uses the same configuration.

### Seeded volume

| Entity | Count |
| --- | --- |
| Users | 15 |
| Companies | 6 |
| Jobs | 14 |
| Posts | 24 |
| Comments | 45 |
| Reactions | 86 |
| Connections | 53 |
| Follows | 28 |
| Conversations / messages | 4 / 16 |
| Notifications | 12 |
| Groups / events / articles | 5 / 5 / 6 |
| Job applications | 10 |
| Saved items | 8 |

Seeded users have generated avatars, covers and résumé PDFs under `server/uploads`. Seeded accounts use the documented demo password below; no production credentials or real user data are included.

---

## Demo accounts

Password for every demo account: **`Password123!`**

| Role | Email | Notes |
| --- | --- | --- |
| Member | `alex.morgan@linkup.dev` | Senior Product Designer; owns the Design Systems Guild group; has posts, applications and saved items |
| Recruiter | `jordan.reed@linkup.dev` | Talent Lead and company admin at Northwind Labs; can post jobs and manage applicants |
| Company admin | `elena.petrova@linkup.dev` | Head of People at Quantum Forge; company page management and analytics |
| Platform admin | `admin@linkup.dev` | Sam Whitaker; full access to `/admin` (users, reports, companies, jobs, subscriptions, audit log) |

Additional seeded profiles (Priya Sharma, Marcus Chen, Diego Alvarez, Harper Lee, Ravi Patel, etc.) can be used as conversation partners or connection targets. Premium sandbox accounts exist for Priya and Marcus.

---

## API documentation

Base URL: `http://localhost:5000/api` (or the proxied `/api` from the client).

- Authentication is a JWT stored in the `linkup_token` HTTP-only cookie.
- Mutating requests accept/return JSON. File uploads use `multipart/form-data`.
- List endpoints accept `page` and `limit` and return `meta` with pagination info.
- Errors return `{ success: false, message }`, with `errors` for validation failures.

Example:

```bash
curl -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"email":"alex.morgan@linkup.dev","password":"Password123!"}' \
  http://localhost:5000/api/auth/login

curl -b cookies.txt "http://localhost:5000/api/posts?filter=for-you&page=1&limit=10"
```

### Route groups

| Prefix | Key endpoints |
| --- | --- |
| `/api/auth` | `POST /register`, `POST /login`, `POST /logout`, `GET /me`, `GET|POST /verify-email`, `POST /resend-verification`, `POST /forgot-password`, `POST /reset-password`, `PUT /password`, `POST /google`, `GET /config` |
| `/api/users` | `GET /:username`, `PUT /me/profile`, `PUT /me/settings`, `PUT /me/onboarding`, `PUT /me/resume`, skills and section CRUD under `/me/...`, `GET /suggestions`, `GET /:username/connections`, `POST /:id/follow`, `GET /:id/followers`, `POST /:id/endorse`, `POST /:id/recommend`, `POST|DELETE /:id/block`, `GET /me/blocked` |
| `/api/posts` | `GET /?filter=for-you|recent|following|saved`, `GET /drafts`, `GET /trending/tags`, `POST /`, `GET|PUT|DELETE /:id`, `POST /:id/react`, comments under `/:id/comments`, `POST /:id/repost`, `POST /:id/share`, `POST /:id/bookmark`, `POST /:id/vote`, `POST /:id/report` |
| `/api/comments` | Update/delete comments and replies |
| `/api/connections` | `GET /overview`, `GET /`, `POST /request`, `POST /:id/respond` (`accept`/`reject`/`withdraw`), `DELETE /:id`, `GET /mutual/:id` |
| `/api/conversations` | `GET /`, `POST /`, `GET /:id/messages`, `POST /:id/messages`, `PUT /:id`, `DELETE /:id`, `POST /:id/mute|archive` |
| `/api/messages` | Message item actions (delete/read) |
| `/api/notifications` | `GET /`, `GET /unread-count`, `POST /read-all`, `POST /:id/read`, `DELETE /:id` |
| `/api/jobs` | `GET /` with filters, `GET /:id`, `POST|PUT|DELETE /:id` (recruiter/admin), `POST /:id/apply`, `POST /:id/click`, `GET /:id/applicants`, `GET /:id/analytics`, `GET /recruiter/overview` |
| `/api/applications` | `GET /me`, `POST /:id/withdraw` |
| `/api/companies` | `GET /`, `GET /me/manage`, `POST /`, `PUT /:id`, `GET /:slug`, `POST /:id/follow`, `GET /:id/followers`, `POST /:id/reviews`, `GET /:id/analytics`, employee management, `GET /:id/analytics` |
| `/api/groups` | `GET /`, `POST /`, `GET /:slug`, `PUT /:slug`, join/leave, member roles, `GET /:id/posts`, group post delete/pin |
| `/api/events` | `GET /`, `GET /sidebar/upcoming`, `POST /`, `GET /:slug`, update/delete, `POST /:id/rsvp`, `GET /:id/attendees` |
| `/api/articles` | `GET /`, `GET /me`, `POST /`, `GET /:slug`, update/delete, `POST /:id/react`, comments under `/:slug/comments`, `POST /:slug/bookmark` |
| `/api/article-comments` | Delete article comments |
| `/api/search` | `GET /?q=&type=`, `GET /suggestions`, `GET /trending`, `GET /people-also-viewed/:username` |
| `/api/saved` | `GET /`, `POST /`, `DELETE /:id`, `POST /:id/move`, collection CRUD under `/collections` |
| `/api/analytics` | `GET /me?days=7|30|90`, `GET /posts/:id`, `GET /recruiter`, `GET /admin` (admin only) |
| `/api/subscriptions` | `GET /plans`, `GET /me`, sandbox `POST /checkout`, `POST /cancel` |
| `/api/admin` | `GET /overview`, `/stats`, `/users`, `/reports`, `/companies`, `/jobs`, `/subscriptions`, `/logs`; `PATCH`/`DELETE` actions; all admin-only |
| `/api/upload` | `POST /?kind=avatar|cover|image|video|document|resume` (multipart `file`) |
| `/api/ai` | `POST /assist`, `POST /skills` (see below) |

### AI endpoints

`POST /api/ai/assist` accepts `{ task, input }` where `task` is one of `headline`, `about`, `post`, `connection_note`, `resume`, `skills`, `career`, `interview`. The response includes `{ provider, content }`. With no `OPENAI_API_KEY`, `provider` is `local` and the UI labels results as local templates. The interface never presents generated text as externally verified fact.

### Uploads

Maximum file size is 15 MB. Allowed types:
- Images: JPEG, PNG, WebP, GIF
- Video: MP4, WebM, QuickTime
- Documents: PDF, DOC/DOCX, plain text

Uploaded files are served from `/uploads/...`.

---

## Realtime events

Socket.IO connects on the same origin (`/socket.io`) and authenticates with the same HTTP-only cookie.

| Direction | Event | Payload |
| --- | --- | --- |
| Client → server | `conversation:join` / `conversation:leave` | conversation id |
| Client → server | `typing` | `{ conversationId, isTyping }` |
| Client → server | `presence:list` | — |
| Server → client | `message:new` | message object |
| Server → client | `typing` | `{ conversationId, userId, name, isTyping }` |
| Server → client | `presence:update` | `{ userId, online }` |
| Server → client | `notification:new` | notification object |

Unauthenticated sockets are rejected.

---

## External integrations

All external integrations are **optional** and enabled only when their environment variables are configured.

### Email
Without SMTP, verification and reset links are logged to the server console, and dev responses include `meta.devVerificationUrl`. Nothing is claimed to have been emailed when mail is not configured.

### Google sign-in
Reserved as an optional integration, but **not enabled in this build**: `POST /api/auth/google` returns `501`, and the client does not render a Google button. Enabling it would require implementing ID-token exchange/verification with a configured OAuth client.

### AI assistant
Without `OPENAI_API_KEY`, the assistant returns deterministic local templates labeled as such in the UI (`Local templates · no external AI configured`). With a key, responses report the configured provider.

### Payments
Checkout is a **sandbox**: plans, subscription records and Premium status are persisted with `provider: 'sandbox'` and `meta.charged: false`. No payment provider is contacted and no real charge occurs. The UI labels this clearly; do not treat sandbox activation as a real payment.

---

## Security and privacy

- Passwords hashed with bcrypt (cost 12); password change requires the current password and re-authenticates the session.
- JWT in an HTTP-only, SameSite=Lax cookie; `Secure` in production. Logout clears the cookie.
- Zod schemas validate auth and critical mutation payloads; Mongoose schemas validate the rest.
- Role-based access control for recruiter, company admin and admin routes; admin APIs also re-check the role server-side.
- Rate limiting on the API and on auth endpoints; Helmet security headers; CORS allow-list.
- Upload type/size filtering with randomized filenames.
- Privacy settings: profile visibility, who can message/connect, email visibility, activity and connection visibility, blocked users.
- Notification preferences respected when creating notifications.
- Admin actions are written to an audit log.
- Article HTML is sanitized with DOMPurify before rendering.
- No production secrets, credentials or real user data are included in the repository or seed data.

---

## Scripts

Run from the repository root:

| Command | Description |
| --- | --- |
| `npm run install:all` | Install root, server and client dependencies |
| `npm run dev` | Run API (5000) and Vite (5173) together |
| `npm run seed` | Clear and re-seed the database (stop the API first) |
| `npm run build` | Build the client to `client/dist` |
| `npm start` | Start the API in production mode (serves `client/dist` when built) |

---

## Production deployment

1. Set `NODE_ENV=production`, a strong `JWT_SECRET`, `CLIENT_URL` (public HTTPS origin) and a real `MONGODB_URI`.
2. Build the client: `npm run build`.
3. Start the API with `npm start`. When `client/dist` exists, Express serves the SPA and falls back to `index.html` for client routes; `/api`, `/uploads` and `/socket.io` remain server-handled.
4. Run `npm run seed` only for a demo/staging deployment — never against a production database with real data.
5. Persist `server/uploads` (or point uploads at object storage in a later iteration).
6. Put the app behind a TLS-terminating reverse proxy and keep `CLIENT_URL` aligned with the public origin so cookies and CORS behave correctly.

Typical platform choices: any Node host (Render, Railway, Fly.io, a VM) plus MongoDB Atlas. No cloud-specific code is required.

---

## Known limitations

- Payments are sandbox-only by design; a real gateway requires credentials and is out of scope for this build.
- Without SMTP, email verification and password-reset mail are not delivered; dev responses expose the verification link instead.
- Without an AI key, the assistant uses local templates and says so.
- JWTs are stateless; logout invalidates the browser session by clearing the cookie, but a copied token remains valid until expiry. Add a token deny-list if immediate global revocation is required.
- Uploads use local disk; multi-instance deployments need shared storage.
- Search is regex/DB-based rather than a dedicated search engine, which is appropriate for this data size.
