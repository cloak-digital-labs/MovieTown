# Deployment, checklist, and rollback

> **Production state (2026-12-30).** Existing production resources were created and deployed in an earlier explicitly approved step; the latest frontend optimization pass did **not** deploy, migrate or modify them. The password-recovery feature (migration `0003_password_reset.sql` and the `/forgot-password` + `/reset-password` pages) is prepared locally only and has **not** been deployed or migrated to production. Commands below change Cloudflare resources only when run deliberately with approval.

Target production architecture:

- Frontend: Cloudflare Pages project at `https://movietown.info`
- API: Cloudflare Worker at `https://api.movietown.info`
- Database: Cloudflare D1 named `movietown-db` (bound as `DB` in the Worker)
- DNS: Cloudflare DNS for `movietown.info`
- Metadata: TMDB API credentials stored only as Worker secrets

## One-time setup

### 1. Authenticate and create production resources (requires approval)

```bash
cd backend
npx wrangler login
npx wrangler d1 create movietown-db
```

The `database_id` for the existing `movietown-db` is already recorded in `backend/wrangler.toml`; create a new database only when setting up a separate environment. The Worker custom-domain route is currently commented out in `wrangler.toml` because `movietown.info` still uses external DNS (not an active Cloudflare zone), so the Worker deploys on `workers.dev` with `workers_dev = true`. After moving the zone/nameservers into Cloudflare, uncomment the `routes` entry for `api.movietown.info` and redeploy.

### 2. Set production secrets and vars

`backend/wrangler.toml` `[vars]` already sets `ENVIRONMENT=production`, `APP_URL=https://movietown.info`, `ALLOWED_ORIGINS=https://movietown.info,https://www.movietown.info`, language/region. Verify these match the final domains.

```bash
npx wrangler secret put TMDB_READ_ACCESS_TOKEN   # or TMDB_API_KEY
# optional provider switches (set to "false" to disable)
npx wrangler secret put EMBED_VIDEASY_ENABLED
npx wrangler secret put EMBED_VIDSRC_ENABLED
npx wrangler secret put EMBED_VIDNEST_ENABLED
npx wrangler secret put EMBED_YOUTUBE_TRAILER_ENABLED
npx wrangler secret put EMBED_CINESRC_ENABLED
npx wrangler secret put EMBED_VIDSTUCK_ENABLED
npx wrangler secret put EMBED_VIDFAST_ENABLED
npx wrangler secret put EMBED_VIDLINK_ENABLED
npx wrangler secret put EMBED_VIDY_ENABLED
npx wrangler secret put EMBED_VIDZEE_ENABLED

# password reset email delivery (Resend) — required for Forgot Password
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put EMAIL_FROM          # verified sender, e.g. "MovieTown <no-reply@movietown.info>"
npx wrangler secret put EMAIL_REPLY_TO      # optional

# optional: durable admin provider toggles (KV, outside the D1 auth tables)
npx wrangler kv namespace create PROVIDER_STATE
# then uncomment [[kv_namespaces]] in wrangler.toml with binding "PROVIDER_STATE" and the returned id
```

Password reset emails are sent through the Resend HTTP API (`https://api.resend.com/emails`). Verify the sending domain in Resend (SPF/DKIM DNS records) before enabling Forgot Password; if `RESEND_API_KEY` or `EMAIL_FROM` is missing the API returns `503 EMAIL_NOT_CONFIGURED`, and if Resend rejects a send it returns `502 EMAIL_SEND_FAILED`. Reset links are built from `APP_URL`, so it must be `https://movietown.info` in production. Optional recovery tuning vars/secrets (defaults in parentheses): `PASSWORD_RESET_TTL_MINUTES` (30, max 30), `EMAIL_TIMEOUT_MS` (10000), `RATE_LIMIT_MAX_FORGOT_PASSWORD` (5 per IP), `RATE_LIMIT_MAX_FORGOT_EMAIL` (3 per email across IPs), `RATE_LIMIT_MAX_RESET_PASSWORD` (10 per IP), `RATE_LIMIT_MAX_RESET_VALIDATE` (30 per IP).

Never commit `.dev.vars`, `.env`, API keys, or tokens.

### 3. Apply production D1 migrations deliberately

Keep local and production separate:

- Local: `npm run db:migrate:local` → `wrangler d1 migrations apply DB --local` (used only for local `.wrangler` state).
- Production: `npm run db:migrate:remote` → `wrangler d1 migrations apply DB --remote` (explicit, requires approval).

Before applying, confirm the target with `npx wrangler d1 migrations list DB --remote` and make sure `database_id` is the production database, not a test database. Apply `0001_init.sql` once for initial setup, `0002_ad_bypass.sql` for ad-bypass support, and `0003_password_reset.sql` for password recovery (adds `password_reset_tokens` with `ON DELETE CASCADE` to `users` plus user/expiry indexes; additive only). Never run destructive SQL (`DROP`, `DELETE`, table rebuilds) without explicit approval and a verified backup/export.

### 4. Deploy the API Worker

```bash
cd backend
npm test                 # run before deploy
npx wrangler deploy      # requires approval
```

Verify `https://api.movietown.info/api/health` returns `{"status":"ok","database":"ok","tmdb":"configured"}` and HTTPS certificate is active.

### 5. Configure and deploy the Pages frontend

Build with the production API URL:

```bash
cd frontend
# create .env.production or set in Pages build env:
# VITE_API_BASE_URL=https://api.movietown.info/api
npm run build            # outputs frontend/dist
npx wrangler pages project create movietown   # once, requires approval
npx wrangler pages deploy dist --project-name movietown
```

For Git integration, configure Pages:

- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL=https://api.movietown.info/api`

Attach the custom domain `movietown.info` (and optionally `www.movietown.info`) to the Pages project; Cloudflare DNS will be created automatically. Verify HTTPS.

Vite emits root-relative `/assets/...` URLs, so deploy `frontend/dist` at the site root. `frontend/public/_redirects` (`/* /index.html 200`) provides the SPA deep-link fallback and `frontend/public/_headers` carries CSP/security headers; both are copied into `dist` by the build. If the API origin differs, update `frontend/public/_headers` `connect-src` (currently allows `'self' https://api.movietown.info`) and add provider hosts if a new verified provider is added.

### 6. Create the first administrator

Public registration always creates a normal `user`. Register the account normally, then promote through the controlled CLI with explicit `--remote` and approval:

```bash
cd backend
npm run admin:promote -- owner@example.com --remote
```

The script targets the `DB` binding and waits 3 seconds with a warning before running remote SQL. For local testing use `--local` (default).

## Redis (Upstash) setup (optional, disabled by default)

Redis is auxiliary only: D1 remains the source of truth for users/sessions/watch history/ad bypass. KV remains for provider settings.

1. Create an Upstash Redis database (REST enabled). Use separate dev/prod databases.
2. Set Worker secrets (never commit values, never expose to frontend):
   `ash
   npx wrangler secret put UPSTASH_REDIS_REST_URL
   npx wrangler secret put UPSTASH_REDIS_REST_TOKEN
   `
3. Enable Redis via env/vars (default is false):
   - REDIS_ENABLED=true
   - REDIS_TIMEOUT_MS=250 (recommended 250-500ms)
4. Local dev: copy `backend/.dev.vars.example` to `backend/.dev.vars` and set the same vars locally.
5. Verify: GET /api/health should report "redis":"ok" (or disabled when off).
6. Rollback: set REDIS_ENABLED=false (or remove secrets). The API falls back to local in-isolate rate limiting and Cache API/memory TMDB caching.

Operational notes:
- Redis is used for atomic global rate limiting and shared hot TMDB response cache (public catalog only).
- Private/auth/admin/user responses are never cached in Redis.
- If Redis times out/errors, requests fall back safely (no secret leakage, no unnecessary API breakage).

## Production environment checklist

- [ ] Domain `movietown.info` is active in Cloudflare DNS; `api.movietown.info` resolves to Worker with valid HTTPS certificate.
- [ ] `backend/wrangler.toml` has real D1 `database_id` and no placeholder.
- [ ] Worker secrets set: TMDB credential, `RESEND_API_KEY`, `EMAIL_FROM` (verified Resend sender), optionally `EMAIL_REPLY_TO`, and provider flags.
- [ ] `ENVIRONMENT=production`, `APP_URL`, `ALLOWED_ORIGINS` match production domains.
- [ ] Production migrations applied deliberately and checked with `wrangler d1 migrations list DB --remote` (`0003_password_reset.sql` creates `password_reset_tokens`).
- [ ] Forgot password sends a branded email whose link points to `https://movietown.info/reset-password?token=...`; unknown emails get the same neutral response; invalid/expired/reused links are rejected; completing a reset signs out existing sessions and the new password works.
- [ ] `/api/health` returns 200 with `database: ok`, `tmdb: configured`.
- [ ] Frontend built with `VITE_API_BASE_URL=https://api.movietown.info/api`; Pages env var set.
- [ ] `_redirects` SPA fallback works on deep link refresh (`/title/movie/550`).
- [ ] `_headers` CSP allows API, TMDB images, and enabled provider iframes; no console CSP violations.
- [ ] CORS: `Origin: https://movietown.info` gets `Access-Control-Allow-Origin` + credentials; unknown origin does not.
- [ ] Cookies in production include `Secure; HttpOnly; SameSite=Lax` and work across `movietown.info` → `api.movietown.info` (same registrable domain).
- [ ] CSRF flow works (register, login, watchlist add/remove, history).
- [ ] Admin promotion works and admin dashboard is forbidden to normal users.
- [ ] Register, login, watchlist, history, continue watching manually verified on desktop and mobile widths.
- [ ] TMDB images load directly from `image.tmdb.org`; missing artwork falls back gracefully.
- [ ] Watch pages auto-load VidY first by default (or the first enabled provider if VidY is toggled off); manual server switching works; unavailable state displays on blocked/failed providers.
- [ ] Only providers with reviewed authorization are enabled (`EMBED_*_ENABLED`), and docs/PROVIDERS.md caveat is acknowledged.
- [ ] Cloudflare dashboard resource usage (Workers requests, D1 reads/writes, bandwidth) reviewed against free-tier limits; logging/analytics left minimal.

## Monitoring and free-tier notes

- `GET /api/health` is a lightweight D1 check + config status; use an external uptime check sparingly.
- Wrangler observability is disabled by default in `wrangler.toml` to avoid unnecessary logs; enable temporarily for debugging if needed.
- Cloudflare Web Analytics is not included (avoids extra scripts/requests). Use Cloudflare dashboard metrics or limited logs.
- Worker free plan subrequest limits: `/api/catalog/home` issues parallel TMDB calls on a cold cache (~20 requests max: 8 lists + 7 regional discover + 2 genres + 4 OTT) and is then cached, staying below typical free-tier subrequest limits. Warm cache requests do not call TMDB.
- No cron triggers, queues, Durable Objects, paid image transformations, or stream proxying are configured. KV is optional and used only for durable admin provider active/inactive overrides (`PROVIDER_STATE`); without it toggles are isolate-local and non-durable.

## Rollback instructions

### Worker rollback

- Preferred: Cloudflare dashboard → Workers & Pages → `movietown-api` → Deployments → choose previous deployment → Rollback; or CLI `npx wrangler rollback` (selects previous deployment).
- Secrets/vars can be reverted in dashboard or with `wrangler secret put` / `wrangler.toml` + redeploy.
- Provider incident: set the specific `EMBED_<PROVIDER>_ENABLED=false` secret/variable and redeploy (or briefly via dashboard vars); no code rollback required.

### Pages frontend rollback

- Cloudflare dashboard → Pages → `movietown` → Deployments → previous deployment → Rollback.
- Or rebuild from the previous known-good commit and deploy. Keep `VITE_API_BASE_URL` unchanged unless API origin changed.

### Database rollback

- D1 migrations here are additive (`0001_init.sql`, `0002_ad_bypass.sql`, `0003_password_reset.sql`). Prefer forward-fix migrations rather than destructive down-migrations.
- For accidental data changes, use D1 Time Travel / export before any repair; restoring a database requires explicit approval. Do not run destructive SQL remotely without approval and a verified backup.
- If a schema change causes an incident, deploy a previous Worker version while preparing a forward-fix migration; keep Worker and schema compatible during transitions.

### Verification after rollback

1. Check `/api/health`.
2. Verify login/logout and a watchlist read/write.
3. Verify `/api/providers` only lists intended enabled providers.
4. Verify homepage, title details, and player idle/error states.
5. Check response headers/CORS/cookies still match policy.
