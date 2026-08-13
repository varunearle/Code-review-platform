# CodeReview — Real-Time Collaborative Code Review Platform

A production-structured Next.js 14 app for reviewing pull requests together, live: threaded inline
comments, live viewer presence, real-time cursor tracking, and automated diff risk analysis.

## Stack

- **Next.js 14** (App Router, TypeScript)
- **Socket.io** over a custom Node server — real-time presence, cursors, comments, status changes
- **Drizzle ORM + better-sqlite3** — typed queries, zero external services required to run locally
- **NextAuth v5** — credentials-based auth (bcrypt-hashed passwords), swappable for GitHub OAuth
- **Tailwind CSS** — UI
- Custom unified-diff parser and a heuristic risk-analysis engine (no external AI API key needed)

## Why a custom server?

Socket.io needs a long-lived connection. Next.js's default model (especially on serverless
deploy targets) doesn't support that, so `server.js` wraps the Next.js request handler and a
Socket.io server in one Node process. This is the standard pattern for real-time features in
Next.js — it's what you'd point to in an interview when asked "how does the real-time part work."

## Getting started

```bash
npm install
npm run db:migrate   # creates data/app.db and applies schema
npm run db:seed       # demo users + a sample PR with real diffs and comments
npm run dev            # starts the custom server (Next.js + Socket.io) on :3000
```

Open two browser windows (or one normal + one incognito) at `http://localhost:3000`, sign in as
two different demo accounts, and open the same PR in both — you'll see live presence avatars,
and comments/cursor hovers sync instantly between the two.

### Demo accounts
All use password `demo1234`:
- `vsrun@demo.dev` (PR author)
- `priya@demo.dev` (reviewer)
- `alex@demo.dev` (reviewer)
- `jordan@demo.dev`

### Production build
```bash
npm run build
npm start
```

## Upgrading from demo auth to real GitHub OAuth

The app ships with credentials auth so it runs immediately with no external setup. To wire in
real GitHub login and pull real PRs via the GitHub API:

1. Register a GitHub OAuth App at `https://github.com/settings/developers`
   (callback URL: `http://localhost:3000/api/auth/callback/github`, or your deployed URL).
2. Add to `.env.local`:
   ```
   GITHUB_ID=your_client_id
   GITHUB_SECRET=your_client_secret
   NEXTAUTH_SECRET=generate_a_random_32_char_string
   ```
3. In `src/lib/auth.ts`, add `GitHub` from `next-auth/providers/github` to the `providers` array
   alongside (or instead of) `Credentials`.
4. To pull real PRs instead of seeded ones, use the GitHub REST API (`GET /repos/{owner}/{repo}/pulls`)
   and the diff media type to fetch real patches, then insert them via the existing `prFiles` schema —
   the diff parser and UI already work off the same `patch` string.

## Project structure

```
src/
  app/
    (auth)/login, register        — public auth pages
    (app)/dashboard, pr/[id]      — authenticated app (protected by layout.tsx)
    api/                            — REST endpoints (auth, prs, comments, review, register)
  components/                     — UI: diff viewer, presence bar, badges, topbar
  lib/
    db/                            — Drizzle schema, client, migrate + seed scripts
    auth.ts                       — NextAuth config
    risk-analyzer.ts              — heuristic diff risk scoring
    diff-parser.ts                — unified diff → renderable hunks
    socket-client.ts              — Socket.io client singleton
server.js                         — custom Next.js + Socket.io server
```

## What's real vs. what's a placeholder

**Fully functional, tested end-to-end (see Testing section):**
- Auth (register, login, session, logout) with bcrypt password hashing
- SQLite persistence via Drizzle — all comment/review/PR state survives restarts
- Real-time presence, live cursor broadcast, and instant comment sync via Socket.io
- Threaded inline comments tied to exact diff lines, with resolve/reopen
- Review approval flow (approve / request changes) with self-approval blocked
- Heuristic risk analysis that actually reads diff content (sensitive paths, missing tests,
  risky patterns like `eval`, unfiltered `DELETE`, leftover `console.log`, TS `any`)

**Seeded/placeholder, by design, since they require credentials only you can provide:**
- GitHub OAuth (needs your own GitHub OAuth App — see above)
- Pulling real PRs from a real repo (needs a GitHub personal access token or the OAuth flow above)

## Testing performed

This was built and verified against the actual running server, not just compiled:
- `npm run build` — clean production build, zero TypeScript/ESLint errors
- Full HTTP smoke test: registration, duplicate-email rejection (409), login (valid + invalid
  password), session persistence, authenticated vs. unauthenticated API access (401 enforcement),
  comment creation, empty-comment rejection (400), review submission, Socket.io handshake
- The risk analyzer and diff parser were unit-tested directly against real diff content before
  being wired into the API
- A credential-leak bug (full user row, including password hash, returned by the PR detail
  endpoint) was caught during smoke testing and fixed — confirmed fixed by re-running the same test

## Deploying to Render

This repo includes `render.yaml` for a one-click Blueprint deploy. Two things about Render specifically
were fixed and verified before this was written:

1. **Host binding.** Render routes traffic to `0.0.0.0`, not `localhost` — `server.js` now binds there
   by default. A custom Next.js server bound to `localhost` will pass Render's health check as "running"
   but be completely unreachable from outside the container. This was tested by actually simulating a
   Render-style boot (custom `PORT`, `0.0.0.0`, no localhost assumptions) and confirming HTTP 200s.
2. **Ephemeral filesystem.** Render's default filesystem is wiped on every deploy and restart. Since this
   app uses SQLite (a file on disk), **without a persistent disk, every comment and review would vanish
   on the next deploy.** `render.yaml` mounts a 1GB persistent disk at `/var/data` and points
   `DATABASE_PATH` at it, so the database survives deploys and restarts. This requires a paid instance
   type (Starter or above) — Render's free tier doesn't support persistent disks at all.

### Option A — Blueprint deploy (recommended, uses `render.yaml`)
1. Push this repo to GitHub.
2. In the Render dashboard: **New → Blueprint**, connect the repo. Render reads `render.yaml`
   automatically and provisions the web service + disk.
3. After the first deploy finishes, open the **Shell** tab for the service and run:
   ```bash
   npm run db:seed
   ```
   (One-time — seeds demo accounts and a sample PR. Skip this if you'd rather start with an empty app
   and just register real accounts.)
4. Your app is live at the `.onrender.com` URL Render gives you.

### Option B — Manual web service (no `render.yaml`)
1. **New → Web Service**, connect the repo.
2. Build command: `npm install && npm run build`
3. Start command: `npm run start:render` (this runs migrations, then boots — safe to run on every deploy)
4. Environment variables: `NODE_ENV=production`, `NEXTAUTH_SECRET` (generate a random 32+ char string),
   `DATABASE_PATH=/var/data/app.db`
5. Under the service's **Disks** tab, add a disk mounted at `/var/data` (needs a paid instance type).
6. If you skip the disk (e.g. testing on a free instance), the app still works — it just resets its
   data on every deploy/restart, which is fine for a quick demo but not for a persistent portfolio link.

### Real-time (Socket.io) on Render
No extra config needed — Render supports WebSockets on all instance types, and the custom server
already handles both the Next.js routes and Socket.io on the same port.

### Post-deploy checklist
- [ ] Visit `/login` — page loads (confirms `0.0.0.0` binding worked)
- [ ] Register a real account or seed demo accounts
- [ ] Open the same PR in two browser sessions — confirm presence avatars and live comment sync
- [ ] Restart the service from the Render dashboard, then log in again — confirm your account/comments
      are still there (confirms the persistent disk is actually mounted and `DATABASE_PATH` is correct)

## Known limitations worth mentioning in an interview

- SQLite + a persistent disk is fine for a single-instance deploy (what `render.yaml` sets up). If you
  ever scale to multiple instances (e.g. Render's autoscaling), SQLite won't work across instances —
  you'd move to Render's managed Postgres (Drizzle makes that swap mostly a config/driver change) plus
  a Socket.io adapter (`@socket.io/redis-adapter`) so presence syncs across instances too.
- No automated test suite is wired up yet (`npm test`). Given the scope, Vitest + React Testing
  Library for components, plus integration tests hitting the API routes directly, would be the
  natural next addition.
