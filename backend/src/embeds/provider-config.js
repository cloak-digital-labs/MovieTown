// Central, independent provider configuration. Adding or enabling a provider
// requires an explicit adapter, an allow-listed hostname, and operator opt-in.
// Provider URLs are never accepted from client input or admin requests.

const EMBED_ALLOW = 'autoplay; fullscreen; encrypted-media; picture-in-picture';

const SANDBOXED_EMBED_IFRAME = Object.freeze({
  sandbox: 'allow-scripts allow-same-origin allow-forms allow-presentation allow-popups',
  allow: EMBED_ALLOW,
  referrerPolicy: 'strict-origin-when-cross-origin',
});

// Some providers detect any sandbox attribute and refuse playback, even when
// scripts/forms are explicitly allowed. Use this policy only for providers
// verified to require an unsandboxed iframe; the host allowlist, CSP frame-src,
// referrer policy and iframe permission allowlist still apply.
const UNSANDBOXED_EMBED_IFRAME = Object.freeze({
  sandbox: null,
  allow: EMBED_ALLOW,
  referrerPolicy: 'strict-origin-when-cross-origin',
});

const TRAILER_IFRAME = Object.freeze({
  sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups',
  allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
  referrerPolicy: 'strict-origin-when-cross-origin',
});

export const PROVIDER_CONFIG = Object.freeze([
  Object.freeze({
    id: 'vidy',
    name: 'Vidy',
    adapter: 'vidy',
    verified: true,
    enabledByDefault: true,
    envFlag: 'EMBED_VIDY_ENABLED',
    mediaTypes: Object.freeze(['movie', 'tv']),
    allowedHosts: Object.freeze(['www.vidy.st']),
    description: 'TMDB-ID embed player at the canonical www.vidy.st host (vidy.st redirects there).',
    iframe: UNSANDBOXED_EMBED_IFRAME,
  }),
  Object.freeze({
    id: 'videasy',
    name: 'Videasy',
    adapter: 'videasy',
    verified: true,
    enabledByDefault: true,
    envFlag: 'EMBED_VIDEASY_ENABLED',
    mediaTypes: Object.freeze(['movie', 'tv']),
    allowedHosts: Object.freeze(['player.videasy.org']),
    description: 'TMDB-ID embed player. URL format verified against videasy.org documentation.',
    iframe: SANDBOXED_EMBED_IFRAME,
  }),
  Object.freeze({
    id: 'vidsrc',
    name: 'VidSrc',
    adapter: 'vidsrc',
    verified: true,
    enabledByDefault: true,
    envFlag: 'EMBED_VIDSRC_ENABLED',
    mediaTypes: Object.freeze(['movie', 'tv']),
    allowedHosts: Object.freeze(['vidsrc.mov']),
    description: 'TMDB-ID embed player. URL format verified against vidsrc.mov documentation.',
    iframe: SANDBOXED_EMBED_IFRAME,
  }),
  Object.freeze({
    id: 'vidnest',
    name: 'VidNest',
    adapter: 'vidnest',
    verified: true,
    enabledByDefault: true,
    envFlag: 'EMBED_VIDNEST_ENABLED',
    mediaTypes: Object.freeze(['movie', 'tv']),
    allowedHosts: Object.freeze(['vidnest.org']),
    description: 'TMDB-ID embed player. URL format verified against vidnest.org documentation.',
    iframe: UNSANDBOXED_EMBED_IFRAME,
  }),
  Object.freeze({
    id: 'youtube-trailer',
    name: 'Official Trailer (YouTube)',
    adapter: 'youtubeTrailer',
    verified: true,
    enabledByDefault: true,
    envFlag: 'EMBED_YOUTUBE_TRAILER_ENABLED',
    mediaTypes: Object.freeze(['movie', 'tv']),
    allowedHosts: Object.freeze(['www.youtube.com']),
    requiresVideoKey: true,
    description: 'Official TMDB trailer/teaser via the documented YouTube embed URL. Not full-title playback.',
    iframe: TRAILER_IFRAME,
  }),
  Object.freeze({
    id: 'cinesrc',
    name: 'CineSrc',
    adapter: 'cinesrc',
    verified: true,
    enabledByDefault: true,
    envFlag: 'EMBED_CINESRC_ENABLED',
    mediaTypes: Object.freeze(['movie', 'tv']),
    allowedHosts: Object.freeze(['cinesrc.st']),
    description: 'TMDB-ID embed player. URL format verified against cinesrc.st/docs.',
    iframe: SANDBOXED_EMBED_IFRAME,
  }),
  Object.freeze({
    id: 'vidstuck',
    name: 'VidStuck',
    adapter: 'vidstuck',
    verified: true,
    enabledByDefault: true,
    envFlag: 'EMBED_VIDSTUCK_ENABLED',
    mediaTypes: Object.freeze(['movie', 'tv']),
    allowedHosts: Object.freeze(['vidstuck.cc']),
    description: 'TMDB-ID embed player. URL format verified against vidstuck.cc/documentation.',
    iframe: UNSANDBOXED_EMBED_IFRAME,
  }),
  Object.freeze({
    id: 'vidfast',
    name: 'VidFast',
    adapter: 'vidfast',
    verified: true,
    enabledByDefault: true,
    envFlag: 'EMBED_VIDFAST_ENABLED',
    mediaTypes: Object.freeze(['movie', 'tv']),
    allowedHosts: Object.freeze(['player.vidfast.vc']),
    description: 'TMDB-ID embed player at the documented player.vidfast.vc origin (docs.vidfast.vc).',
    iframe: UNSANDBOXED_EMBED_IFRAME,
  }),
  Object.freeze({
    id: 'vidlink',
    name: 'VidLink',
    adapter: 'vidlink',
    verified: true,
    enabledByDefault: true,
    envFlag: 'EMBED_VIDLINK_ENABLED',
    mediaTypes: Object.freeze(['movie', 'tv']),
    allowedHosts: Object.freeze(['vidlink.pro']),
    description: 'TMDB-ID embed player. URL format verified against vidlink.pro documentation.',
    iframe: UNSANDBOXED_EMBED_IFRAME,
  }),
  Object.freeze({
    id: 'vidzee',
    name: 'Vidzee',
    adapter: 'vidzee',
    verified: true,
    enabledByDefault: true,
    envFlag: 'EMBED_VIDZEE_ENABLED',
    mediaTypes: Object.freeze(['movie', 'tv']),
    allowedHosts: Object.freeze(['vidzee.site']),
    description: 'TMDB-ID embed player. URL format verified against vidzee.site API documentation.',
    iframe: UNSANDBOXED_EMBED_IFRAME,
  }),
]);

export const PROVIDER_BY_ID = new Map(PROVIDER_CONFIG.map((provider) => [provider.id, provider]));
