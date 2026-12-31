# Testing and verification status

## Automated checks run in this environment

### Backend tests

Command: `cd backend && npm test`

Result: **28 tests passed, 0 failed** (Node.js `node:test`, using an in-memory D1-compatible adapter over Node's built-in `node:sqlite` and the real migration SQL).

Coverage:

- **Security/validation (`security.test.js`)** — PBKDF2 hash/verify; embed URL allowlist rejection of `http`, foreign hosts, ports, credentials, `javascript:`; independent provider flags; migration table/index/constraint checks; foreign key cascade; CORS allow/block + security headers; CSRF missing/wrong token/bad origin rejection; production cookie flags (`HttpOnly`, `Secure`, `SameSite=Lax`).
- **Authentication (`auth.test.js`)** — registration creates only `user` and rejects role injection; duplicate email 409; login success/failure; current session; logout revocation; session expiry; password change verifies current password and revokes other sessions; admin route forbidden/allowed after server-side promotion; profile update; login rate limit 429 + `Retry-After`; malformed JSON/validation errors.
- **User data (`user-data.test.js`)** — auth guard on user routes; `private, no-store`; per-user watchlist isolation; upsert without duplicates; deletion; history/continue watching ordering; movie vs TV season/episode validation; progress completion at 95%; history deletion; admin diagnostics without secrets.
- **Providers (`providers.test.js`)** — exact movie/TV URL patterns for Vidy, Videasy, VidSrc, VidNest, YouTube trailer, CineSrc, VidStuck, VidFast, VidLink and Vidzee; VidY/Vidy first in the provider registry and public list as the default player server; per-provider sandbox policy (six verified unsandboxed exceptions vs. sandboxed providers), limited iframe permissions, referrer policy; invalid ID/season/unknown/disabled rejection; public provider list excludes disabled/unverified and secrets; resolve endpoint success/error paths; admin-only provider active/inactive toggle with KV persistence, strict body validation, rejection of add routes, and immediate effect on `/providers` and `/providers/resolve`.
- **Catalogue/cache (`catalog.test.js`)** — mocked TMDB: list normalisation; cache reuse prevents duplicate TMDB requests; home rails and regional/OTT filter URLs; multi-search filters people and case-insensitive cache reuse; detail/season normalisation with missing metadata; 404/400 handling; upstream 500 → 502; timeout → 504; missing TMDB config → 503.

### Frontend build

Command: `cd frontend && npm run build`

Result: **passed** (`vite v6.4.6`, 1627 modules transformed, production bundle emitted to `frontend/dist` with route-level chunks, lazy-loaded `Player`/`EpisodeSelector` chunks and a cacheable `react` vendor chunk). CSS 44.34 kB (7.98 kB gzip); initial JS is 32.91 kB entry (10.62 kB gzip) + 262.70 kB React/Router vendor chunk (83.31 kB gzip); route and player chunks load on demand. Build succeeds with zero errors/warnings.

Frontend optimization pass verified in this build:
- Responsive TMDB `srcSet`/`sizes` images with `loading="lazy"` and `decoding="async"` below the fold, eager/high-priority hero and detail artwork, preconnect/dns-prefetch hints and broken-image fallbacks.
- Lazy-loaded watch-page player and episode picker, route prefetching on hover/focus, React Router production bundle alias, and vendor chunk splitting for long-term caching.
- CSS-only micro-interactions, skeleton shimmer and page transitions honoring `prefers-reduced-motion`, tightened page spacing, improved mobile grids and refined navigation/cards.
- No production resources were deployed, migrated or otherwise modified by this pass.

### Local Worker/D1 smoke test

- `cd backend && npm run db:migrate:local` applied `0001_init.sql` to local Wrangler D1 (11 commands successful).
- Started the API locally with `npx wrangler dev --local --port 8787 --var TMDB_API_KEY:test-key --var ENVIRONMENT:development` and verified with PowerShell `WebRequestSession`:
  - `GET /api/health` → `200 {"status":"ok","database":"ok","tmdb":"configured"}`.
  - `GET /api/providers` → `200` listing the enabled + verified providers.
  - `GET /api/auth/csrf` → `200` with `mt_csrf` cookie and token.
  - `POST /api/auth/register` (with CSRF header) → `201` creating a `role: "user"` account.
  - `GET /api/auth/me` (with session cookie) → `200` returning that user.
  - `POST /api/user/watchlist` → `201`; `GET /api/user/watchlist` → `200` with `Cache-Control: private, no-store`.
- These smoke calls wrote only to local Wrangler D1 state under `backend/.wrangler` (git-ignored). Live TMDB catalogue calls require a real credential and are not verified here.

### D1 migration check

The migration file is applied fresh in every backend test database and asserted for expected tables/indexes/constraints, foreign-key cascades and invalid role rejection.

### Production deployment performed (2026-12-30, explicitly approved)

- **Backend Worker**: `movietown-api` deployed to `https://movietown-api.devcdlabs.workers.dev` (custom domain route pending because `movietown.info` is not an active zone in this Cloudflare account).
- **Database**: `movietown-db` (`c6d3311d-667b-4a11-8a64-f9baf8ac7c39`); `0001_init.sql` was applied remotely (11 commands) and the four required tables were confirmed in D1.
- **Frontend Pages**: built with `VITE_API_BASE_URL=https://api.movietown.info/api`, deployed to the existing `movietown` Pages project (production URL `https://movietown.pages.dev`, deployment `https://f2d48679.movietown.pages.dev`). `_headers` CSP and SPA deep-link fallback verified on the pages.dev deployment.
- **Custom domains**: `movietown.info` and `www.movietown.info` were added to the Pages project and are `pending` with `CNAME record not set`. The domain currently uses external DNS (apex points to a disabled Vercel deployment; nameservers are not Cloudflare).
- **Production auth smoke**: CSRF cookie (`mt_csrf`), registration (`201`, `role: "user"`), `/auth/me`, watchlist add (`201`), watchlist read (`200`, `private, no-store`), and logout (`200`) all succeeded against the deployed Worker + remote D1 using a temporary account that was deleted afterward. `/api/health` returns `200 {"status":"ok","database":"ok","tmdb":"configured"}`.
- **Production bug found and fixed**: Cloudflare Workers Web Crypto rejects PBKDF2 iteration counts above 100,000 (`NotSupportedError`); hashing was changed from 210,000 to 100,000 iterations, tests and docs updated, redeployed, and auth smoke re-verified.
- **Live TMDB catalogue verified**: after valid TMDB credentials were set as Worker secrets, deployed endpoints returned `200` with live data: `/api/catalog/home` (all home rails populated), `/api/catalog/genres`, `/api/catalog/list`, `/api/catalog/discover`, `/api/catalog/search`, `/api/catalog/movie/550`, and `/api/catalog/tv/1396/season/1`.

## Not verified / requires external credentials or manual testing

1. **TMDB edge cases in production** — live happy-path catalogue endpoints are verified. Missing artwork, TMDB rate limiting, timeout, and upstream error states are covered by mocked tests and should also be spot-checked during manual post-deploy QA.
2. **Real provider playback** — URL patterns and validation are tested, and sandbox compatibility for each provider's movie embed was checked in Chromium. Full video playback, ads, geo-restrictions, availability and terms/authorization were not verified end-to-end. See docs/PROVIDERS.md.
3. **Custom domains / end-to-end site over production domains** — `movietown.info`, `www.movietown.info`, and `api.movietown.info` are not yet routed to the new deployments. DNS changes are required (see docs/DEPLOYMENT.md); until then the production API is only reachable at workers.dev and the frontend built for `api.movietown.info` cannot load catalogue data on pages.dev.
4. **Cross-origin cookie/CORS flow on real domains** — validated in unit tests with simulated origins and in production smoke on workers.dev (no Origin header); real `movietown.info` ↔ `api.movietown.info` behavior must be confirmed after DNS cutover.
5. **Mobile responsiveness** — layouts use responsive Tailwind breakpoints and touch-friendly controls, but were not verified in real mobile browsers/DevTools.
6. **Broken TMDB images over network** — `Artwork` handles missing/null paths and `onError` fallback, and null paths are covered in backend normalisation tests; real broken external image URLs were not browser-tested.
7. **Accessibility audit / Lighthouse** — semantic labels, keyboard controls, focus rings, lazy loading and reduced-motion fallbacks are implemented and bundle sizes were profiled during the optimization pass, but no automated Lighthouse/axe audit was run.

## Recommended post-deploy verification

- Follow `docs/DEPLOYMENT.md` production checklist.
- Run manual browser checks on desktop + mobile widths: home rails, search suggestions, filter pagination, detail seasons accordion, login/register, watchlist, history/continue watching, password change, logout-all, admin access control, player idle → play → server switch → unavailable state.
- Test with TMDB credentials missing/valid/rate-limited to confirm UI error states.
