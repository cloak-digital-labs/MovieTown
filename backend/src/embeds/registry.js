import { PROVIDER_BY_ID, PROVIDER_CONFIG } from './provider-config.js';
import { validateEmbedUrl, validatePlaybackContext } from './validation.js';
import videasy from './providers/videasy.js';
import vidsrc from './providers/vidsrc.js';
import vidnest from './providers/vidnest.js';
import youtubeTrailer from './providers/youtubeTrailer.js';
import cinesrc from './providers/cinesrc.js';
import vidstuck from './providers/vidstuck.js';
import vidfast from './providers/vidfast.js';
import vidlink from './providers/vidlink.js';
import vidy from './providers/vidy.js';
import vidzee from './providers/vidzee.js';

const ADAPTERS = new Map([
  [videasy.id, videasy],
  [vidsrc.id, vidsrc],
  [vidnest.id, vidnest],
  [youtubeTrailer.id, youtubeTrailer],
  [cinesrc.id, cinesrc],
  [vidstuck.id, vidstuck],
  [vidfast.id, vidfast],
  [vidlink.id, vidlink],
  [vidy.id, vidy],
  [vidzee.id, vidzee],
]);

for (const definition of PROVIDER_CONFIG) {
  if (!ADAPTERS.has(definition.id)) throw new Error(`Missing adapter for provider: ${definition.id}`);
}

export function isProviderEnabled(definition, config) {
  if (!definition.verified) return false;
  const flag = config.providerFlags?.[definition.id];
  return flag === undefined ? definition.enabledByDefault : Boolean(flag);
}

/**
 * Public representation: safe to return to the browser. Never includes URLs,
 * adapter internals or environment values.
 */
export function serializeProvider(definition, config) {
  const enabled = isProviderEnabled(definition, config);
  return {
    id: definition.id,
    name: definition.name,
    description: definition.description,
    mediaTypes: [...definition.mediaTypes],
    verified: definition.verified,
    enabled,
    capabilities: {
      movie: definition.mediaTypes.includes('movie'),
      tv: definition.mediaTypes.includes('tv'),
      requiresVideoKey: Boolean(definition.requiresVideoKey),
    },
  };
}

export function listProviders(config) {
  return PROVIDER_CONFIG.map((definition) => serializeProvider(definition, config));
}

export function listEnabledProviders(config) {
  return PROVIDER_CONFIG
    .filter((definition) => isProviderEnabled(definition, config))
    .map((definition) => serializeProvider(definition, config));
}

export function getPublicProvider(providerId, config) {
  const definition = PROVIDER_BY_ID.get(providerId);
  if (!definition || !isProviderEnabled(definition, config)) return null;
  return serializeProvider(definition, config);
}

export function resolvePlayback({ config, providerId, mediaType, tmdbId, season, episode, videoKey }) {
  const definition = PROVIDER_BY_ID.get(providerId);
  if (!definition) return { error: 'UNKNOWN_PROVIDER' };
  if (!isProviderEnabled(definition, config)) return { error: 'PROVIDER_DISABLED' };
  if (!definition.mediaTypes.includes(mediaType)) return { error: 'UNSUPPORTED_MEDIA_TYPE' };

  const valid = validatePlaybackContext({
    mediaType,
    tmdbId,
    season,
    episode,
    videoKey,
    requiresVideoKey: Boolean(definition.requiresVideoKey),
  });
  if (!valid) return { error: 'INVALID_PLAYBACK_CONTEXT' };

  const adapter = ADAPTERS.get(definition.id);
  const url = adapter.buildEmbedUrl({ mediaType, tmdbId, season, episode, videoKey });
  const safeUrl = url ? validateEmbedUrl(url, definition.allowedHosts) : null;
  if (!safeUrl) return { error: 'PROVIDER_URL_REJECTED' };

  return {
    provider: serializeProvider(definition, config),
    playback: {
      url: safeUrl,
      iframe: { ...definition.iframe },
    },
  };
}
