# Security

## Authentication

- **Password hashing:** PBKDF2-SHA256 via Web Crypto, 100,000 iterations (Cloudflare Workers Web Crypto rejects PBKDF2 iteration counts above 100,000), 16-byte random salt, 32-byte derived key, stored as `pbkdf2$sha256$100000$<salt>$<hash>`. Verification is constant-time over the derived bytes. Works in Workers and Node without native dependencies.
- **Sessions:** 256-bit random token in an `HttpOnly`, `SameSite=Lax`, `Path=/` cookie; `Secure` in production (`ENVIRONMENT=production`). Only SHA-256 hash of the token is stored in D1. Sessions have expiry (`SESSION_TTL_SECONDS`, default 7 days), expired sessions are deleted on login, logout revokes the current session, "logout all" and password change revoke other sessions.
- **Registration:** `registerSchema` is strict; only `name`, `email`, `password` are accepted. Role is hard-coded to `user`. Any attempt to inject `role` is rejected with `VALIDATION_ERROR`.
- **Login:** generic `Email or password is incorrect.` response; missing-user path performs a dummy PBKDF2 operation to reduce timing signal.
- **Password reset:** `POST /api/auth/forgot-password` returns the same neutral `200` confirmation whether or not the email is registered (no account enumeration). Tokens are 256-bit random values sent only in the emailed link; D1 stores only their SHA-256 hash in `password_reset_tokens` with a 15–30 minute lifetime (default and maximum 30 minutes). Only one token per user is active (new requests delete old tokens), expiry is checked and stale rows are deleted, and consumption is an atomic conditional delete (`DELETE ... WHERE id = ? AND expires_at > ?`) so a token works once even under concurrent requests. A successful reset stores a new PBKDF2 hash, revokes all sessions for the user, clears the session cookie and deletes outstanding tokens. Tokens are never returned by the API or written to logs; failed email delivery deletes the token and returns an honest error (`503 EMAIL_NOT_CONFIGURED` / `502 EMAIL_SEND_FAILED`). Reset links are built from `APP_URL` (production origin), never from the request host.
- **Rate limiting:** fixed-window isolate-local limiter for login, register, password and password-recovery endpoints, returning `429` with `Retry-After`. Forgot-password is limited per IP (default 5) and per email across all IPs (default 3) per window; reset attempts and token validations are limited per IP (10 / 30). This is free-tier compatible; for globally distributed abuse protection add Cloudflare edge rate-limiting/WAF rules (note: some advanced WAF features may be paid).

## CSRF and CORS

- Double-submit cookie: `GET /api/auth/csrf` sets a non-HttpOnly `mt_csrf` cookie and returns the token. Every `POST`/`PUT`/`PATCH`/`DELETE` under `/api/*` must send `X-CSRF-Token` matching the cookie (timing-safe comparison).
- If an `Origin` header is present on a state-changing request, it must match `ALLOWED_ORIGINS` (or `APP_URL` in production).
- CORS allows credentials only for exact configured origins, with `GET,POST,PUT,PATCH,DELETE,OPTIONS` and `Content-Type,X-CSRF-Token`; preflight from unknown origins is rejected.
- Frontend API client automatically obtains/refreshes the CSRF token and sends credentials.

## Authorization

- `attachUser` only runs on auth/user/admin routes; `/api/user/*` requires a valid session; `/api/admin/*` requires `role === 'admin'`.
- Admin role cannot be self-assigned through any API. Promotion is performed only with `backend/scripts/promote-admin.mjs` using Wrangler D1 (local by default; explicit `--remote` required for production, with a warning delay).
- Admin endpoints expose read-only stats and users (no password hashes), plus provider status. `PATCH /api/admin/providers/:providerId` can only flip an existing registered provider's `enabled` boolean; there is no API to add, remove or edit providers, provider URLs/hosts, or user roles. The toggle route is covered by the admin guard, CSRF/Origin checks, strict Zod body validation (`{enabled: boolean}` only) and `private, no-store`.

## Input validation and database

- Zod schemas validate request bodies and query/route params (TMDB IDs, media types, seasons/episodes, pagination bounds, provider resolve inputs, watchlist/history payloads). JSON body size capped at manuscript level (`Content-Length` > 32KB rejected) and invalid JSON returns `400 INVALID_JSON`.
- All D1 statements use `.prepare(...).bind(...)`; no string-concatenated SQL with user input.
- D1 schema uses CHECK constraints for roles, media types, IDs, progress values and completed state, foreign keys with `ON DELETE CASCADE`, unique constraints to prevent duplicates, and targeted indexes.

## Provider security

- Provider definitions are code constants with exact hostname allowlists. Adapter URLs are validated again by `validateEmbedUrl` (`https` only, no port, no credentials, exact host match) before being returned.
- Client-supplied URLs are never accepted. Only validated numeric TMDB IDs, season/episode integers and 11-character YouTube keys from TMDB metadata are used.
- Providers must be both `verified` and enabled to appear publicly or resolve. Runtime admin toggles are stored in the optional `PROVIDER_STATE` KV namespace (not D1) and are sanitised against the known provider registry; a `verified: false` provider can never be enabled by env flag or toggle. Without a KV binding, overrides are isolate-local and non-durable.
- Iframe attributes come from per-provider server config (`sandbox`, `allow`, `referrerPolicy`) and include `allowFullScreen`; opening a watch page auto-loads only the default provider (VidY when available, otherwise the first available provider). Other providers are never preloaded.
- Sandboxing is the default. Six providers (`vidnest`, `vidstuck`, `vidfast`, `vidlink`, `vidy`, `vidzee`) were verified to reject any sandbox attribute and refuse playback, so those providers alone return `sandbox: null` and the frontend omits the attribute for that response. This is never a global opt-out: `videasy`, `vidsrc`, `cinesrc`, and the YouTube trailer retain a sandbox, and the unsandboxed providers still rely on exact host allowlists, `frame-src` CSP, server-generated URLs, default-only auto-loading, restricted iframe permissions, strict referrer policy, and no proxying or automatic redirects.
- No third-party video content is proxied, downloaded, or stored.
- The YouTube trailer provider is limited to official TMDB video keys and is clearly marked as a trailer, not full-title playback.

## Transport and headers

- Backend responses: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`, strict API `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'`, HSTS in production, `Vary: Origin`.
- Frontend `public/_headers` sets a CSP allowing TMDB images, the API origin, and only the known provider iframe hosts (update `frame-src`/`connect-src` if adding a provider or changing API domain).
- Production requires HTTPS via Cloudflare Pages/Worker custom domains.

## Secrets and operations

- TMDB credentials, Resend email credentials (`RESEND_API_KEY`, `EMAIL_FROM`, optional `EMAIL_REPLY_TO`), provider flags and session config are Worker secrets/vars; never in frontend code or `VITE_*` variables. Password-reset links are generated from `APP_URL` and never expose the server API origin.
- `.env`, `.dev.vars`, `.wrangler/`, `node_modules/`, `dist/` are git-ignored.
- Logging is minimal: server errors log only error name/code, never request bodies, cookies, tokens or API keys.
- Local and production D1 are separate Wrangler contexts; remote migration commands are explicit and not run automatically.
