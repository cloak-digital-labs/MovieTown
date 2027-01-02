# MovieTown

MovieTown is a lightweight, production-oriented movie and TV discovery platform built for Cloudflare's free tier. It uses TMDB for metadata and images, Cloudflare D1 for user-owned data, and a modular TMDB-ID embed provider layer for playback.

> MovieTown does not host, download, proxy, or stream video files. Playback is rendered in a third-party provider's iframe only after the user explicitly presses play. See [docs/PROVIDERS.md](docs/PROVIDERS.md) for verification status and caveats.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, JavaScript/JSX, React Router, Tailwind CSS, Lucide React, native Fetch API |
| Backend | Cloudflare Workers, Hono, JavaScript ES Modules, Zod |
| Database | Cloudflare D1 (SQLite), prepared statements, migrations, indexes |
| Hosting | Cloudflare Pages (static frontend), Cloudflare Workers (API), Cloudflare D1 |
| Metadata | TMDB API (server-side only), direct `image.tmdb.org` image URLs |
| Domain plan | `movietown.info` (frontend), `api.movietown.info` (API) |

## Repository structure

```text
MovieTown/
├── frontend/        React 19 + Vite app (independently buildable/deployable)
│   ├── public/      SPA redirects, security headers, robots.txt
│   └── src/
│       ├── components/
│       ├── features/player/   Player, ServerSelector, EpisodeSelector, playerService
│       ├── lib/               API client, auth context, hooks, formatting, SEO
│       └── pages/             Lazy-loaded route pages
├── backend/         Hono API Worker + D1 migrations + tests
│   ├── migrations/  0001_init.sql, 0002_ad_bypass.sql, 0003_password_reset.sql (users, sessions, watchlist, watch_history, password_reset_tokens)
│   ├── scripts/     Controlled admin promotion CLI
│   ├── src/
│   │   ├── embeds/  providers/, registry.js, validation.js, provider-config.js
│   │   ├── app.js   Routes and middleware
│   │   ├── email.js Resend transactional email templates
│   │   ├── tmdb.js  TMDB integration and normalisation
│   │   ├── cache.js Edge + memory cache helper
│   │   └── security.js
│   └── tests/       node:test integration/unit tests
├── docs/            Architecture, API, caching, security, providers, deployment, testing
└── README.md
```

Frontend and backend have their own `package.json`, lockfile, environment files, and deployment commands. Secrets are never prefixed with `VITE_` and are never shipped to the browser.

## Quick start (local)

Requirements: Node.js 20+ (Node 22+ recommended for `node:sqlite` in backend tests) and npm. No local PostgreSQL is needed — D1 runs locally through Wrangler.

### 1. Backend API Worker

```bash
cd backend
npm install
cp .dev.vars.example .dev.vars
# Edit backend/.dev.vars and set TMDB_API_KEY or TMDB_READ_ACCESS_TOKEN
npm run db:migrate:local     # applies migrations to the LOCAL D1 database only
npm run dev                  # http://localhost:8787
```

Local D1 data is stored under `backend/.wrangler/state`. `db:migrate:remote` is a separate, explicit command and is never invoked by local scripts or tests.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                  # http://localhost:5173, /api proxied to localhost:8787
```

If TMDB credentials are missing, the API returns a clear `TMDB_NOT_CONFIGURED` error and the UI shows a setup message instead of inventing catalogue data.

### Tests and build checks

```bash
cd backend && npm test      # 56 tests pass (as recorded in docs/TESTING.md)
cd frontend && npm run build
```

## Environment variables

### Backend (`backend/.dev.vars` locally, Worker secrets/vars in production)

| Variable | Purpose |
| --- | --- |
| `TMDB_API_KEY` / `TMDB_READ_ACCESS_TOKEN` | TMDB v3 API key or v4 read token (server-only). One is required. |
| `TMDB_LANGUAGE` | Metadata locale, default `en-US`. |
| `TMDB_REGION` | Watch-region for OTT discover filters, default `IN`. |
| `TMDB_TIMEOUT_MS` | Upstream TMDB timeout in ms, default `8000`. |
| `APP_URL` | Public frontend origin. Also used to build password-reset links (`/reset-password?token=...`); production must be `https://movietown.info`. |
| `ALLOWED_ORIGINS` | Comma-separated CORS/CSRF-allowed frontend origins. |
| `ENVIRONMENT` | `development` or `production` (enables `Secure` cookies/HSTS in production). |
| `SESSION_TTL_SECONDS` | Session lifetime, default 7 days (max 30 days). |
| `RATE_LIMIT_WINDOW_SECONDS`, `RATE_LIMIT_MAX_LOGIN`, `RATE_LIMIT_MAX_REGISTER` | Isolate-local rate limiting tuning. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend API key and verified sender address (e.g. `MovieTown <no-reply@movietown.info>`) for password-reset emails. Both are required for Forgot Password; when unset the API returns `503 EMAIL_NOT_CONFIGURED` instead of faking a successful send. |
| `EMAIL_REPLY_TO`, `EMAIL_TIMEOUT_MS` | Optional reply-to address and Resend request timeout in ms (default `10000`). |
| `PASSWORD_RESET_TTL_MINUTES` | Password-reset link lifetime in minutes (default and maximum `30`). |
| `RATE_LIMIT_MAX_FORGOT_PASSWORD`, `RATE_LIMIT_MAX_FORGOT_EMAIL`, `RATE_LIMIT_MAX_RESET_PASSWORD`, `RATE_LIMIT_MAX_RESET_VALIDATE` | Password-recovery limits per window: reset requests per IP (`5`) and per email across IPs (`3`), reset attempts per IP (`10`), token validations per IP (`30`). |
| `EMBED_VIDEASY_ENABLED`, `EMBED_VIDSRC_ENABLED`, `EMBED_VIDNEST_ENABLED`, `EMBED_YOUTUBE_TRAILER_ENABLED`, `EMBED_CINESRC_ENABLED`, `EMBED_VIDSTUCK_ENABLED`, `EMBED_VIDFAST_ENABLED`, `EMBED_VIDLINK_ENABLED`, `EMBED_VIDY_ENABLED`, `EMBED_VIDZEE_ENABLED` | Independent provider switches (`true`/`false`). Admins can also toggle existing providers active/inactive at runtime from the dashboard (stored in optional KV binding `PROVIDER_STATE`). |

### Frontend (`frontend/.env`)

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Optional API base URL. Leave empty locally (Vite proxy). Production: `https://api.movietown.info/api`. |

## Features

- Cinematic black/charcoal/red responsive UI with a large trending hero, manual hero pager, genre chips and horizontal rails.
- Home rails: trending movies and TV, Punjabi, Bollywood, Hollywood and South Indian movies, popular/top-rated/upcoming/now-playing movies, popular/top-rated TV, and OTT discover filters (Netflix, Prime Video, Disney+ Hotstar, ZEE5 for India).
- Browse pages for movies and TV with genre, language, year, sort and OTT provider filters, pagination and loading skeletons.
- Search page + navbar search with debounced suggestions.
- Movie/TV detail pages with backdrop, poster, metadata, certification, cast, seasons/episodes accordion, recommendations and similar titles.
- Watch pages with movie playback or TV season/episode selection. VidY is first in the server list and auto-loads as the default server when available (falling back to the first enabled provider); manual server selector; no automatic provider redirects; clear unavailable state.
- Email/password registration and login, HTTP-only session cookies, CSRF protection, session revocation, profile updates and password changes.
- Forgot password and reset password flow: branded single-use emailed link, token validation, password strength meter, show/hide password toggles, and full session revocation after reset.
- Watchlist, watch history and continue-watching persisted in D1 per user.
- Admin dashboard (stats, user list, provider status with active/inactive toggles). Admins can only toggle existing providers; provider definitions/URLs are fixed server-side and the role can only be granted via a controlled server-side CLI.
- Lazy-loaded routes plus lazy-loaded watch-page player and episode picker, hover/focus route prefetching, responsive TMDB `srcSet` artwork with lazy loading and broken-image fallbacks, React/Router vendor chunk splitting, CSS-only micro-interactions honoring `prefers-reduced-motion`, route error boundary and dynamic titles/meta tags.

## Authentication and admin roles

- Passwords are hashed with PBKDF2-SHA256 (100,000 iterations — the Cloudflare Workers Web Crypto maximum — with unique salt).
- Sessions use random 256-bit tokens stored only as SHA-256 hashes in D1, delivered in `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies.
- State-changing requests require a double-submit CSRF token (`GET /api/auth/csrf` + `X-CSRF-Token`) and, when present, an allow-listed `Origin`.
- Password reset uses 256-bit random, single-use tokens that expire after at most 30 minutes and are stored only as SHA-256 hashes in D1. A new request invalidates older links, a successful reset revokes every existing session, and the request endpoint returns the same neutral confirmation for registered and unknown emails.
- Public registration always creates a `user`; the Zod schema is strict and rejects extra fields such as `role`.
- Promote an existing account to admin using the controlled CLI (local by default, explicit `--remote` for production):

```bash
cd backend
npm run admin:promote -- user@example.com --local
npm run admin:promote -- user@example.com --remote   # asks for explicit flag; warns before running
```

## Playback providers

Providers live in `backend/src/embeds/` and are independently configurable: Vidy (VidY, default player server), Videasy, VidSrc, VidNest, YouTube Trailer, CineSrc, VidStuck, VidFast, VidLink and Vidzee. Only providers that are both `verified` and enabled are listed by `/api/providers` and can be resolved. URLs are built by fixed adapters, validated against exact hostname allowlists (`https` only, no ports/credentials), and never accepted from clients or admins. Admins can only switch existing providers active/inactive; see [docs/PROVIDERS.md](docs/PROVIDERS.md) for hosts, URL patterns, runtime toggle persistence and compliance caveats.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Caching strategy](docs/CACHING.md)
- [Security](docs/SECURITY.md)
- [Playback providers](docs/PROVIDERS.md)
- [Deployment, checklist and rollback](docs/DEPLOYMENT.md)
- [Testing evidence and remaining unverified items](docs/TESTING.md)

## Attribution

Movie metadata and images are provided by TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
