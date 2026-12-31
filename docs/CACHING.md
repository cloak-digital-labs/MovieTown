# Caching strategy

MovieTown caches only public catalogue metadata. Private user data is always `private, no-store`.

## Layers

1. **Cloudflare Cache API (`caches.default`)** in the Worker: stores normalised TMDB JSON under an internal synthetic key. Fallback-safe: cache failures never break a request.
2. **Per-isolate memory L1** (`backend/src/cache.js`): short-lived (max 30 seconds, capped at 300 entries) cache to avoid repeated Cache API lookups and duplicate calls during concurrent requests.
3. **Browser / edge HTTP cache** via response `Cache-Control` headers set by the API routes.
4. **Frontend in-memory cache** in `src/lib/api.js`: in-flight GET de-duplication for every GET, plus opt-in short TTL client caching (30–300 seconds) for public catalog calls and provider list.

## TMDB response TTLs (`backend/src/tmdb.js`)

| Data | TTL | Rationale |
| --- | --- | --- |
| Genres (`movie`, `tv`) | 24 hours | Rarely changes |
| Trending movies/TV | 1 hour | Changes over time |
| Popular movies/TV | 6 hours | Slow-moving ranking |
| Top rated movies/TV | 24 hours | Effectively stable |
| Upcoming movies | 6 hours | Release dates change occasionally |
| Now playing / on the air TV | 1 hour | Time-sensitive |
| Discover (regional rails, filters, OTT) | 6 hours | Filter combinations cached independently by query |
| Title details (+ credits, recs, similar, videos, ratings) | 6 hours | Public metadata |
| TV season details/episodes | 12 hours | Stable episode metadata |
| Search results | 10 minutes | Short-lived; query lower-cased in cache key |

Cache keys include TMDB language and watch region so changing locale/region does not leak wrong-language/region data. Cache keys also include normalised query/filter/page values.

## API response headers

| Route group | Cache-Control |
| --- | --- |
| `/api/catalog/home`, `/api/catalog/list`, `/api/catalog/discover`, `/api/catalog/search` | `public, max-age=60, s-maxage=300` |
| `/api/catalog/genres` | `public, max-age=300, s-maxage=3600` |
| `/api/catalog/:mediaType/:id`, `/api/catalog/tv/:id/season/:n` | `public, max-age=300, s-maxage=3600` |
| `/api/providers` | `public, max-age=60` |
| `/api/providers/resolve` | `no-store` (resolved URL/iframe config only returned on demand) |
| `/api/auth/*` | `no-store` |
| `/api/user/*` | `private, no-store` |
| `/api/admin/*` | `private, no-store` |

## Private data rules

- Session authentication (`attachUser`) is only applied to routes that need it. Public catalog endpoints never read the session or D1, so they can never accidentally be personalised or cached per-user.
- Personalized data (continue watching, watchlist, history) is fetched by separate `/api/user/*` requests and stored only in React state.
- User-specific responses are marked `private, no-store` and are never passed to `cachedJson`.
- CSRF cookie/token endpoints are `no-store`.

## What is not cached

- Video streams or iframe pages (third-party origins; never fetched by our Worker).
- TMDB images (browser loads directly from `image.tmdb.org`; no Worker proxy/transformation).
- Auth/login/register responses.
