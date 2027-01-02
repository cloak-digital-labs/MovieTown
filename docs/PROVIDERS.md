# Playback providers

MovieTown's player layer is deliberately separate from TMDB metadata. Providers receive TMDB identifiers and are rendered in a responsive iframe. No provider stream passes through MovieTown's Worker.

## Configuration

Defined in `backend/src/embeds/provider-config.js` and wired to adapters in `backend/src/embeds/registry.js`. URLs are generated only by fixed server-side adapters; clients and admins never submit provider URLs.

| Provider ID | Display name | Media | Host | URL pattern (movie / TV) | Iframe sandbox | Default | Env flag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `vidy` | Vidy | movie, tv | `www.vidy.st` | `/movie/{tmdbId}` / `/tv/{tmdbId}/{season}/{episode}` | omitted* | enabled (default player server) | `EMBED_VIDY_ENABLED` |
| `videasy` | Videasy | movie, tv | `player.videasy.org` | `/movie/{tmdbId}` / `/tv/{tmdbId}/{season}/{episode}` | sandboxed | enabled | `EMBED_VIDEASY_ENABLED` |
| `vidsrc` | VidSrc | movie, tv | `vidsrc.mov` | `/embed/movie/{tmdbId}` / `/embed/tv/{tmdbId}/{season}/{episode}` | sandboxed | enabled | `EMBED_VIDSRC_ENABLED` |
| `vidnest` | VidNest | movie, tv | `vidnest.org` | `/movie/{tmdbId}` / `/tv/{tmdbId}/{season}/{episode}` | omitted* | enabled | `EMBED_VIDNEST_ENABLED` |
| `youtube-trailer` | Official Trailer (YouTube) | movie, tv (trailer only) | `www.youtube.com` | `/embed/{videoKey}` | sandboxed (narrow) | enabled | `EMBED_YOUTUBE_TRAILER_ENABLED` |
| `cinesrc` | CineSrc | movie, tv | `cinesrc.st` | `/embed/movie/{tmdbId}` / `/embed/tv/{tmdbId}?s={season}&e={episode}` | sandboxed | enabled | `EMBED_CINESRC_ENABLED` |
| `vidstuck` | VidStuck | movie, tv | `vidstuck.cc` | `/embed/movie/{tmdbId}` / `/embed/tv/{tmdbId}/{season}/{episode}` | omitted* | enabled | `EMBED_VIDSTUCK_ENABLED` |
| `vidfast` | VidFast | movie, tv | `player.vidfast.vc` | `/movie/{tmdbId}` / `/tv/{tmdbId}/{season}/{episode}` | omitted* | enabled | `EMBED_VIDFAST_ENABLED` |
| `vidlink` | VidLink | movie, tv | `vidlink.pro` | `/movie/{tmdbId}` / `/tv/{tmdbId}/{season}/{episode}` | omitted* | enabled | `EMBED_VIDLINK_ENABLED` |
| `vidzee` | Vidzee | movie, tv | `vidzee.site` | `/embed/movie/{tmdbId}` / `/embed/tv/{tmdbId}/{season}/{episode}` | omitted* | enabled | `EMBED_VIDZEE_ENABLED` |

`vidy` is listed first and is the player's default server. When it is enabled and available for the title, it is automatically selected and loaded first; if an admin or env flag disables it, the player falls back to the first other enabled provider in the order above. No other provider's configuration is changed by the default selection.

\* These providers were verified to detect any iframe `sandbox` attribute and display an error (for example “Please Disable Sandbox” or “Sandbox Detected”) instead of the player, even when `allow-scripts` and `allow-forms` are present. Their server iframe policy returns `sandbox: null`, and `Player.jsx` omits the attribute only when it receives `null`.

Notes on canonical hosts:

- `vidfast.vc` documentation specifies the player origin `https://player.vidfast.vc`; the apex host is not allow-listed.
- `vidy.st` responds with a `308` redirect to the canonical `https://www.vidy.st` host, so the adapter uses `www.vidy.st`.
- `vidnest.fun` redirects to `https://vidnest.org`; the adapter uses the requested `vidnest.org` host.
- `videasy.org` documentation references the player host `https://player.videasy.org` (the existing `videasy` provider).
- `cinesrc.st` uses query parameters for TV episodes (`?s={season}&e={episode}`) while the other providers use path segments.

Each provider can be disabled independently through its `EMBED_*_ENABLED` env flag/secret. Only providers that are both verified and enabled are returned by `GET /api/providers` and accepted by `GET /api/providers/resolve`.

## Admin active/inactive toggles

Admins can toggle any registered provider active or inactive from the Admin dashboard, which calls `PATCH /api/admin/providers/:providerId` with `{ "enabled": true | false }`.

- Admins can only toggle `enabled` for providers that already exist in the server-side registry. There is no API to add, remove, rename, re-host or edit providers or their URLs.
- The route requires `role === "admin"` and the normal CSRF + Origin checks.
- Overrides are stored in the optional Workers KV namespace bound as `PROVIDER_STATE` (key `provider-overrides:v1`), so the D1 schema (`users`, `sessions`, `watchlist`, `watch_history`, `password_reset_tokens`) stays unchanged.
- Precedence: admin override (KV) → `EMBED_*_ENABLED` env flag/secret → provider default.
- Without a `PROVIDER_STATE` KV binding (for example local dev or a single isolate), overrides work per isolate and are not shared or durable across restarts. Create the KV namespace and set the binding before relying on durable production toggles (see `docs/DEPLOYMENT.md`).
- A provider marked `verified: false` in code can never be enabled by a toggle or env flag.

## Validation

- TMDB IDs must be positive integers `<= 2,147,483,647`.
- Season and episode numbers must be integers `1..999`; TV resolution requires both.
- YouTube trailer keys must be 11 characters from TMDB video metadata and video site must be YouTube (chosen in the backend normaliser).
- Adapters build URLs with `new URL(path, origin)`. A final gate rejects anything that is not `https:`, has credentials or a port, or whose hostname is not in the provider's exact allowlist.
- Zod validates resolve query params before reaching the registry, and admin toggle payloads are strict (`{ enabled: boolean }` only).
- URL patterns are checked in automated tests (`backend/tests/providers.test.js`), including exact movie/TV URLs, host allowlist rejection and admin toggle behaviour.

## Iframe policy

- When a movie or TV episode watch page opens, the player automatically selects and loads VidY first when it is enabled and available; if VidY is disabled or unavailable, it auto-loads the first other available provider in registry order.
- No automatic redirects or automatic fallback between servers. If the auto-loaded server errors or is unavailable, the UI shows an unavailable state with Retry and keeps the manual server selector available.
- `sandbox`, `allow`, and `referrerPolicy` are returned by the server from per-provider config. `videasy`, `vidsrc`, and `cinesrc` use `allow-scripts allow-same-origin allow-forms allow-presentation allow-popups`; YouTube uses a narrower set without forms/popups. The six providers marked `omitted*` above receive `sandbox: null` and the frontend omits the attribute. All iframes also receive `allowFullScreen`, a strict referrer policy, and only playback-related permissions in `allow`.
- The unsandboxed exception is intentionally narrow and provider-specific: never remove the sandbox attribute globally or from a provider unless a browser check confirms it rejects sandboxed embeds. Those providers remain protected by the exact host allowlist, `frame-src` CSP, server-only URL generation, no proxying/downloading, default-only auto-loading, and no automatic redirects or fallback. Re-test a provider's sandbox compatibility when its embed changes.
- Switching server while a player is active is a manual user action and replaces the iframe source; opening another title or switching episodes resets playback and auto-loads the default server again.
- Only the selected provider's URL is resolved/loaded; other providers are not preloaded.

## Compliance and verification status

**What was verified automatically:** host allowlist checking, URL construction for movie and TV patterns, ID/season/episode validation, disabled/unknown provider rejection, admin-only toggling and persistence, CSRF protection on the toggle route, and per-provider iframe sandbox/allow/referrer policy. These are covered by backend tests. Each provider URL pattern above was checked against the provider's published embed documentation and the allow-listed host was probed over HTTPS during implementation. Sandbox compatibility was also checked in Chromium for every provider's movie embed: `videasy`, `vidsrc`, `cinesrc`, and the YouTube embed load with the sandboxed policy, while `vidnest`, `vidstuck`, `vidfast`, `vidlink`, `vidy`, and `vidzee` reject a sandbox attribute and load when it is omitted.

**What was NOT verified end-to-end in this environment:** full video playback success, geo-availability, ad behaviour, or actual streaming legality/authorization. MovieTown does not bypass DRM, authentication, paywalls, or access restrictions. Before enabling a provider publicly, the operator should review its current terms/authorization, confirm the domain/pattern still matches its documentation, and manually test playback for both movie and TV on desktop and mobile. Providers are independent: if authorization for a third-party service cannot be confirmed, toggle it inactive in the Admin dashboard or set its `EMBED_*_ENABLED=false` flag. The YouTube trailer provider remains an authorized fallback that does not claim full-title playback.

Keep `frontend/public/_headers` `frame-src` in sync with the allow-listed provider hosts when adding a new provider or changing a host.
