# API reference

Base URL: local `http://localhost:8787/api`, production `https://api.movietown.info/api`.

All responses are JSON. Errors use `{ "error": "message", "code": "CODE" }`.

## Public catalogue (no auth, no D1 reads, cached)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | `{status, database, tmdb}` (`tmdb` is `configured` or `missing`) |
| GET | `/catalog/genres` | `{genres: {movie: [...], tv: [...]}}` |
| GET | `/catalog/home` | Hero (5 trending), genres, and rails: trending/popular/top rated/upcoming/now playing, Punjabi/Bollywood/Hollywood/South Indian movies, TV rails, OTT rails |
| GET | `/catalog/list?type=movie\|tv&category=trending\|popular\|top_rated\|upcoming\|now_playing\|on_the_air&page=1` | TMDB list endpoint |
| GET | `/catalog/discover?type=movie\|tv&page=&genre=&language=&year=&sort=popular\|top_rated\|newest&provider=netflix\|prime\|hotstar\|zee5` | Discover filters; invalid filter values are sanitised/dropped |
| GET | `/catalog/search?q=&type=multi\|movie\|tv&page=1` | Search; multi filters out people |
| GET | `/catalog/:mediaType/:id` | Movie/TV details with credits, recs, similar, certification, trailerKey, seasons |
| GET | `/catalog/tv/:id/season/:seasonNumber` | Season with episodes |

Common error codes: `TMDB_NOT_CONFIGURED` (503), `TMDB_TIMEOUT` (504), `TMDB_UPSTREAM_ERROR` (502), `TMDB_RATE_LIMITED` (503), `VALIDATION_ERROR` (400), `NOT_FOUND` (404).

### Normalised title summary

```json
{
  "id": 550,
  "mediaType": "movie",
  "title": "Fight Club",
  "overview": "...",
  "posterPath": "/poster.jpg",
  "backdropPath": "/backdrop.jpg",
  "rating": 8.4,
  "voteCount": 29000,
  "popularity": 50.2,
  "releaseDate": "1999-10-15",
  "year": "1999",
  "genreIds": [18],
  "originalLanguage": "en"
}
```

Missing images/metadata become `null`/empty values.

## Auth

State-changing routes require CSRF cookie + `X-CSRF-Token` header.

| Method | Path | Auth | Body / notes |
| --- | --- | --- | --- |
| GET | `/auth/csrf` | none | Sets `mt_csrf` cookie, returns `{csrfToken}` |
| POST | `/auth/register` | none | `{name, email, password}` strict; always creates `role: "user"` |
| POST | `/auth/login` | none | `{email, password}`; rate-limited |
| POST | `/auth/logout` | optional | Revokes current session |
| POST | `/auth/logout-all` | user | Revokes all sessions for the user |
| GET | `/auth/me` | optional | `{user}` or `{user: null}` |
| PATCH | `/auth/profile` | user | `{name}` |
| POST | `/auth/password` | user | `{currentPassword, newPassword}`; revokes other sessions |
| POST | `/auth/forgot-password` | none | `{email}`; rate-limited per IP and per email. Returns the same `200 {ok:true,message,expiresInMinutes}` for any valid email (no account enumeration) and sends a branded reset link only when the account exists. `503 EMAIL_NOT_CONFIGURED` when `RESEND_API_KEY`/`EMAIL_FROM` are unset; `502 EMAIL_SEND_FAILED` if delivery fails (token is removed). `Cache-Control: no-store`. |
| POST | `/auth/reset-password/validate` | none | `{token}`; rate-limited. Returns `{valid:true,expiresAt}` or `400 RESET_TOKEN_INVALID` (expired tokens are deleted). `Cache-Control: no-store`. |
| POST | `/auth/reset-password` | none | `{token,newPassword,confirmPassword}` strict; `400 VALIDATION_ERROR` for weak or mismatched passwords, `400 RESET_TOKEN_INVALID` for invalid/expired/reused tokens. Atomically consumes the token once, stores the new PBKDF2 hash, revokes all sessions for the user and clears the session cookie. `Cache-Control: no-store`. |

Session cookie: `mt_session` (`HttpOnly`, `SameSite=Lax`, `Secure` in production).

Password-reset links are built from `APP_URL` as `${APP_URL}/reset-password?token=...`. The token is a 256-bit random value sent only in the email; D1 stores only its SHA-256 hash in `password_reset_tokens`, with an expiry of `PASSWORD_RESET_TTL_MINUTES` minutes (default and maximum 30). Only one token per user is active — a new request replaces the previous one — and tokens are single-use. Reset and request routes return `429 RATE_LIMITED` with `Retry-After` when their limits are exceeded; state-changing routes require the standard CSRF header and allowed `Origin`.

## User data (private, `Cache-Control: private, no-store`)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/user/watchlist?limit=50&offset=0` | Saved items |
| POST | `/user/watchlist` | `{tmdbId, mediaType, title, posterPath?}` upsert |
| DELETE | `/user/watchlist/:mediaType/:tmdbId` | Remove saved item |
| GET | `/user/history?limit=50&offset=0` | Watch history ordered by recent |
| POST | `/user/history` | `{tmdbId, mediaType, title, posterPath?, seasonNumber?, episodeNumber?, progressSeconds?, durationSeconds?}` upsert; TV requires season+episode together; movie rejects them; ≥95% progress marks completed |
| GET | `/user/continue` | Incomplete history entries ordered by recent |
| DELETE | `/user/history/:mediaType/:tmdbId?season=&episode=` | Remove one episode/entry or all entries for title if season/episode omitted |

## Playback providers

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/providers` | Only enabled + verified providers: id, name, description, mediaTypes, capabilities, enabled, verified |
| GET | `/providers/resolve?providerId=&mediaType=&tmdbId=&season=&episode=&videoKey=` | Validates IDs and builds fixed provider URL. Returns `{provider, playback: {url, iframe: {sandbox, allow, referrerPolicy}}}`; `sandbox` is a token string or `null` for providers that reject sandboxed iframes (omit the attribute when `null`). Errors: 404 `PROVIDER_UNAVAILABLE`, 400 `VALIDATION_ERROR`/`INVALID_PLAYBACK_CONTEXT`/`UNSUPPORTED_MEDIA_TYPE`, 502 `PROVIDER_URL_REJECTED` |

## Admin (role `admin`, private, no-store)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/admin/stats` | Totals + recent users |
| GET | `/admin/users?limit=50&offset=0` | Safe user fields only |
| GET | `/admin/providers` | All registered provider definitions with enabled/verified status |
| PATCH | `/admin/providers/:providerId` | Body `{enabled: boolean}` strict. Toggles an existing registered provider active/inactive; persisted via the optional `PROVIDER_STATE` KV binding. Returns `{provider}`. Errors: 404 `PROVIDER_NOT_FOUND`, 400 `VALIDATION_ERROR` |

Admins can only toggle existing providers active or inactive. No API exists to change roles, add/remove providers, or change provider names/URLs/hosts; provider definitions live in server-side code and admin assignment is via `backend/scripts/promote-admin.mjs`. The PATCH route requires the standard CSRF token + allowed Origin checks.

## Diagnostics

`GET /api/health` returns 503 with `status: "degraded"` if D1 is unreachable.
