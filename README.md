# MovieTown

MovieTown is a complete movie and TV discovery application with a cinematic black-and-red interface, automatic TMDB metadata, PostgreSQL-backed accounts and viewing data, an authorized embed player, and a role-based admin dashboard.

## Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, lazy-loaded routes
- **API:** Hono on Node.js, with the same app exported for Cloudflare Workers
- **Database:** PostgreSQL + Prisma ORM and migrations
- **Workers database path:** Prisma PostgreSQL driver adapter (`@prisma/adapter-pg`) with `nodejs_compat` and request-scoped clients
- **Metadata:** TMDB API, server-side only, with in-memory TTL caching
- **Deployment:** Cloudflare Pages for the React app and Cloudflare Workers for the API

## Quick start (local)

Requirements: Node.js 20+, npm, and PostgreSQL 14+.

```bash
npm install
cp .env.example .env
# Edit .env with your own DATABASE_URL, ADMIN_EMAIL and ADMIN_PASSWORD.
# Optionally set VIEWER_EMAIL and VIEWER_PASSWORD for a local viewer.
set -a; source ./.env; set +a
createdb -U postgres movietown
npm run setup
npm run dev
```

`npm run setup` generates Prisma Client, pushes the schema for local development, and seeds local demo accounts and authorized sample embed sources. For a migration-based workflow, use `npm run db:migrate` instead of `db:push`.

Open **http://127.0.0.1:5173**. Vite proxies `/api` to the Node API on port 3000.

### Initial accounts

Set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` in `.env` before running `npm run setup`. Optionally set `VIEWER_EMAIL` and `VIEWER_PASSWORD` to create a local viewer account. The seed script reads these values from the environment and does not print passwords or embed credentials in source control.

### Production-style local build

```bash
npm run build
npm start
# Open http://127.0.0.1:3000
```

## Environment variables

Copy `.env.example` to `.env`. Secrets must never be prefixed with `VITE_`; they are read only by the server.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. Use a pooled/TLS URL for direct Worker connections; a `HYPERDRIVE` binding is also supported. |
| `TMDB_API_KEY` | TMDB v3 API key, server-side only. |
| `TMDB_READ_ACCESS_TOKEN` | Alternative TMDB v4 read token; takes precedence for Authorization header use. |
| `TMDB_LANGUAGE` | Metadata locale, default `en-US`. |
| `APP_URL` | Public frontend origin used in canonical sitemap/robots URLs. |
| `RESEND_API_KEY` | Optional Resend API key for password-reset email. |
| `EMAIL_FROM` | Verified sender identity for reset email. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Required initial super administrator credentials. |
| `VIEWER_EMAIL`, `VIEWER_PASSWORD` | Optional local viewer account. |
| `ALLOWED_EMBED_HOSTS` | Comma-separated authorized HTTPS embed host allowlist. |
| `RATE_LIMIT_MAX` | Login attempts allowed per IP per 15 minutes (default 20). |
| `PORT` | Local Node API port (default 3000). |

If TMDB credentials are absent, the app uses a clearly labelled **demo catalog** with local SVG artwork so every page and test remains usable. Add TMDB credentials and restart to enable automatic live metadata. TMDB supplies metadata and images, not streaming video files.

## Features

- Responsive dark cinematic homepage with hero, trending, popular, latest, top-rated, TV, continue-watching, recommendations and genre rails.
- Movie/TV browse pages, genre directory, advanced search, filters, pagination and skeleton loading.
- Title details with backdrop, poster, ratings, credits, runtime, age rating, similar titles and expandable TV seasons/episodes.
- Email/password registration and login, guest browsing, forgot-password OTP, database-backed sessions and role-based access.
- Watchlist, watch history, recently viewed, continue watching, profile editing, favorite genres, generated avatars and password changes.
- Authorized player source switching, direct-video and iframe support, loading/error states, fullscreen and persisted direct-video progress.
- Admin analytics, user growth/activity charts, popular content, embed-source management, user role/delete controls and contact-message inbox.
- English, Hindi and Punjabi interface translations through a centralized dictionary. The interface language selector does not change catalog content.
- About, Contact, FAQ, Terms, Privacy, custom 403/404/500 pages and a runtime error boundary.
- Dynamic document metadata, Open Graph tags, JSON-LD, XML sitemap, robots.txt, lazy images and route-level code splitting.

The advanced search includes the requested original-language field. There are no user reviews, comments, age-rating filters, advertisements or payment systems.

## Authentication and security

- Passwords use PBKDF2-SHA256 with 210,000 iterations and a unique salt through Web Crypto.
- Session tokens are random, stored only as SHA-256 hashes in PostgreSQL, and sent in HTTP-only, SameSite=Lax cookies. Cookies are `Secure` in production.
- A double-submit CSRF cookie/header is required for every mutating API request.
- Login attempts are rate-limited. The default limiter is process/isolate-local; use Cloudflare KV or a Durable Object if you need a shared limiter across many isolates.
- Zod validates request bodies. Admin routes enforce `ADMIN` or `SUPER_ADMIN`; user deletion, role changes and source deletion require `SUPER_ADMIN`.
- Embed URLs must use HTTPS and an authorized host allowlist. Only add sources you have permission to use; MovieTown does not scrape or bypass third-party restrictions.
- The seeded player sources are open-license Blender Foundation videos or a locally hosted MDN CC0 sample clip for demonstration. They are not copyrighted movie streams. Replace them with licensed sources through **Admin → Embed sources**.

## Database and migrations

The schema is in `prisma/schema.prisma`; the initial migration is in `prisma/migrations/20261230000000_init`.

```bash
# Local development
npm run db:push

# Production / CI
DATABASE_URL="your-production-url" npm run db:migrate
```

Prisma models cover users, sessions, password resets, watchlist items, view history, playback progress, embed sources and contact messages. Deleting a user cascades to their private data.

## Tests

```bash
# Set DATABASE_URL to a disposable local test database first.
npm test
```

The integration suite generates its own test-only account credentials at runtime; no account passwords are stored in the test file. uses the real local PostgreSQL database and covers registration, login, CSRF rejection, session lookup, password reset, watchlist, playback progress, history, contact messages, admin permissions, embed-source management and deletion. A separate mocked TMDB test verifies details, search, credits, certification, similar titles, trailers and season/episode normalization without requiring a live API key.

The Workers entry point was also smoke-tested with `wrangler dev --local`, including real PostgreSQL queries, login, session lookup and watchlist writes.

## Cloudflare deployment

### 1. Prepare PostgreSQL

Use a hosted PostgreSQL provider with TLS and a transaction pooler, or put Hyperdrive in front of it. A database on your laptop is not reachable from Cloudflare. Apply migrations from your deployment machine:

```bash
DATABASE_URL="postgresql://user:password@host:5432/database?sslmode=require" npx prisma migrate deploy
```

### 2. Deploy the API Worker

Update `wrangler.toml` with your Worker name and compatibility date. Set `APP_URL` to the public Pages origin (the current production default is `https://movietown.pages.dev`; use your custom domain if applicable), then authenticate and set secrets:

```bash
npx wrangler login
npx wrangler secret put DATABASE_URL  # omit when using the HYPERDRIVE binding
npx wrangler secret put TMDB_API_KEY       # or TMDB_READ_ACCESS_TOKEN
npx wrangler secret put RESEND_API_KEY     # optional, for production email
npx wrangler deploy
```

The Worker uses `nodejs_compat` and creates a Prisma client per request for TCP safety. Configure either the `HYPERDRIVE` binding or `DATABASE_URL`; direct database connections must allow Cloudflare's network and TLS. Do not commit `.dev.vars` or production credentials.

`ADMIN_EMAIL` and `ADMIN_PASSWORD` are consumed by the one-time Node seed command, not by the Worker. A Worker secret with either name does not create or promote an administrator. If production needs its initial super admin, run the seed from a controlled environment with the intended database and credentials after reviewing its embed-source upserts and legacy sample cleanup. An existing account is promoted only when the configured password verifies against that account; the seed never changes its password.

For local Worker development, create `.dev.vars` from `.env.example` and run:

```bash
npx wrangler dev --local --port 8787
```

### 3. Deploy the Pages frontend

```bash
npm run build
npx wrangler pages project create movietown   # once, if needed
npx wrangler pages deploy dist --project-name movietown
npx wrangler pages secret put API_ORIGIN --project-name movietown
# Enter the deployed Worker URL, for example https://movietown-api.your-subdomain.workers.dev
```

`functions/[[path]].js` proxies same-origin `/api`, `/sitemap.xml` and `/robots.txt` requests to that Worker. `public/_redirects` provides the SPA fallback. Set the Pages project's production environment variable `APP_URL` to the final custom domain if you use one, and update the Worker's `APP_URL` to match.

For GitHub, push this directory to a new repository and connect it to Cloudflare Pages for automatic builds. Keep all secret values in Cloudflare/GitHub Actions secrets rather than source control.

## Project structure

```text
src/                 React pages, components, translations and API client
server/              Hono routes, auth, TMDB adapter, database and tests
prisma/              Schema and SQL migrations
public/              Local artwork, favicon, robots and SPA redirects
functions/           Cloudflare Pages same-origin API proxy
worker.js            Cloudflare Workers entry point
wrangler.toml        Worker configuration
```

Movie metadata and images are provided by TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
