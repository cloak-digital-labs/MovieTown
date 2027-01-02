# Architecture

## Monorepo boundaries

- `frontend/` is a static React 19 SPA. It talks to the backend only through `src/lib/api.js` (single API client with CSRF handling, credentials, timeout, in-flight de-duplication and optional short-lived GET cache).
- `backend/` is a single Cloudflare Worker built with Hono. It owns TMDB access, D1 access, authentication, validation, caching and provider URL resolution.
- `docs/` documents decisions, deployment, security, caching and verification status.

There are no shared runtime packages between frontend and backend to keep each side independently buildable and deployable.

## Request flow

```text
Browser (Pages: movietown.info)
  └─ fetch /api/... or https://api.movietown.info/api/...
       └─ Cloudflare Worker (api.movietown.info)
            ├─ Public catalogue  -> TMDB API (cached in Cache API + 30s memory L1)
            ├─ Playback resolve  -> fixed provider adapter (no TMDB call, no D1 call)
            ├─ Auth / watchlist / history / admin -> D1 (prepared statements)
            └─ Forgot password -> D1 + Resend transactional email (HTTPS API)
```

The frontend never receives TMDB credentials or provider secrets. TMDB images are loaded directly from `image.tmdb.org` by the browser; no image proxy or Worker transformation is used.

## Database design (D1)

Migrations: `backend/migrations/0001_init.sql`, `0002_ad_bypass.sql`, `0003_password_reset.sql`.

| Table | Purpose | Constraints / indexes |
| --- | --- | --- |
| `users` | Account, role (`user`/`admin`), PBKDF2 hash, ad-bypass flag, timestamps | unique email, role CHECK constraint, `idx_users_created_at` |
| `sessions` | Hashed session tokens with expiry | unique `token_hash`, FK cascade to users, indexes on `user_id` and `expires_at` |
| `watchlist` | User-owned saved titles | PK `(user_id, tmdb_id, media_type)`, FK cascade, `idx_watchlist_user_created` |
| `watch_history` | History/progress keyed by title + season/episode | unique `(user_id, tmdb_id, media_type, season_number, episode_number)`, FK cascade, indexes on watched/continue queries |
| `password_reset_tokens` | Single-use hashed password-reset tokens with expiry | unique `token_hash`, FK cascade to users, indexes on `user_id` and `expires_at` |

Design choices:

- Only user-owned data is stored. Full TMDB catalogues are never copied into D1; only minimal display fields (`title`, `poster_path`) accompany saved history/watchlist rows to avoid extra TMDB calls when listing them.
- No video files, provider URL tables, redundant session tables, or scheduled jobs. Admin provider toggles are intentionally kept out of D1 in the optional `PROVIDER_STATE` KV binding.
- `watchlist` upserts use `ON CONFLICT ... DO UPDATE ... RETURNING` to avoid a read-then-write round trip. Session creation, password changes and password resets use `DB.batch()` for atomic multi-statement operations.
- Password recovery stores only SHA-256 hashes of 256-bit reset tokens, enforces a single active token per user and deletes tokens on use, expiry or replacement. Reset links are built from `APP_URL`; transactional email is sent through the Resend HTTP API (`backend/src/email.js`) using Worker secrets.
- `watch_history` doubles as continue-watching storage: `completed` is derived when progress reaches 95% of a known duration. Movie rows use season/episode `0` so the unique constraint works reliably with SQLite NULL semantics.

## TMDB integration

Implemented in `backend/src/tmdb.js`.

- Supports both TMDB v3 API key and v4 read access token (server-side only).
- Endpoints covered: trending movies/TV, popular movies/TV, top-rated movies/TV, upcoming movies, now playing, on-the-air TV, discover filters (genre, language, year, sort, OTT provider for `TMDB_REGION`), multi/movie/TV search, genres, title details (credits, recommendations, similar, videos/trailer, release dates/content ratings), seasons and episodes.
- Home regional rails:
  - Punjabi: `with_original_language=pa`
  - Bollywood: `with_original_language=hi`
  - Hollywood: `with_original_language=en`
  - South Indian: discover merged across `te`, `ta`, `ml`, `kn`, de-duplicated by TMDB ID and sorted by popularity.
- OTT rails use TMDB watch-provider filters for India (`netflix=8`, `prime=119`, `hotstar=122`, `zee5=232`) with `watch_region=IN` and `flatrate`. They are metadata filters, not live availability guarantees.
- Every TMDB response is normalised to a stable shape with null-safe handling for missing posters, backdrops, overviews, trailers, certifications, seasons and credits.
- Upstream requests use `AbortController` with `TMDB_TIMEOUT_MS` (8s default). 404 → API 404, 429 → 503 `TMDB_RATE_LIMITED`, other non-OK → 502, timeout → 504, missing credentials → 503 `TMDB_NOT_CONFIGURED`.
- No background synchronisation or cron jobs are used.

## Playback architecture

```text
backend/src/embeds/
  provider-config.js      independent provider definitions, hosts, iframe policy
  validation.js           ID validation and final URL safety gate
  registry.js             enablement, public serialisation, URL resolution
  state.js                optional KV-backed admin active/inactive overrides
  providers/
    createTmdbProvider.js factory for TMDB-ID adapters
    videasy.js / vidsrc.js / vidnest.js / cinesrc.js / vidstuck.js
    vidfast.js / vidlink.js / vidy.js / vidzee.js / youtubeTrailer.js
```

```text
frontend/src/features/player/
  Player.jsx              iframe lifecycle, default auto-load, loading/error/unavailable states
  ServerSelector.jsx      manual server switching
  EpisodeSelector.jsx     seasons/episodes for TV
  playerService.js        provider fetch + resolve calls
```

Key rules enforced:

- VidY is ordered first in the provider registry and is the default player server. Opening a movie or TV episode auto-loads VidY when available; if it is disabled, the first other available provider is auto-loaded. Switching servers remains manual; failures never trigger automatic redirects or fallback loops.
- Only enabled and verified providers are listed publicly. Enablement is the admin override (stored in optional KV binding `PROVIDER_STATE`, outside D1) over the provider's `EMBED_*_ENABLED` env flag; a `verified: false` provider is never enabled.
- Admins can only toggle an existing registered provider active/inactive; provider definitions, names, hosts and URL adapters are fixed server-side.
- TV requires both season and episode; movie and TV ID bounds are validated on the backend and at the schema level.
- `resolvePlayback` builds URLs only through fixed adapters and re-validates `https`, exact host allowlist, no port, and no credentials.
- Sandbox/allow/referrerPolicy attributes come from server provider config, not user input.
- No video streams are proxied through the Worker.

## Resource protection

- Worker execution stays short: catalogue reads are cached before TMDB is called; D1 reads only happen for authenticated user/admin routes (public catalogue does not touch D1).
- TMDB home data is fetched in parallel with `Promise.allSettled`; individual rail failures degrade gracefully to empty lists unless every request fails.
- Frontend lazy-loads every route plus the watch-page `Player` and `EpisodeSelector` chunks, prefetches route modules on hover/focus, and serves responsive TMDB image candidates through `srcSet`/`sizes` with lazy loading below the fold and a `preconnect` hint for `image.tmdb.org`. The build aliases React Router to its production entry and splits React/Router into a cacheable vendor chunk so the application entry stays small; the API client de-duplicates in-flight GETs to avoid React StrictMode/duplicate navigation requests.
- No analytics scripts, no charting libraries, no animation libraries; animations are CSS/Tailwind transitions and keyframes with `prefers-reduced-motion` fallbacks.
