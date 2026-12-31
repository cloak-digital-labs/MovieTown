import { api } from '../../lib/api.js';

export const DEFAULT_PROVIDER_ID = 'vidy';

export function prioritizeDefaultProvider(providers = []) {
  const index = providers.findIndex((provider) => provider.id === DEFAULT_PROVIDER_ID);
  if (index <= 0) return providers;
  return [providers[index], ...providers.slice(0, index), ...providers.slice(index + 1)];
}

export async function resolveProvider({ providerId, mediaType, tmdbId, season, episode, videoKey }) {
  const params = new URLSearchParams({
    providerId,
    mediaType,
    tmdbId: String(tmdbId),
  });
  if (season) params.set('season', String(season));
  if (episode) params.set('episode', String(episode));
  if (videoKey) params.set('videoKey', videoKey);
  return api.get(`/providers/resolve?${params.toString()}`);
}

export function isProviderAvailable(provider, { mediaType, season, episode, videoKey }) {
  if (!provider?.enabled || !provider?.verified) return false;
  if (!provider.mediaTypes?.includes(mediaType)) return false;
  if (provider.capabilities?.requiresVideoKey) return Boolean(videoKey);
  if (mediaType === 'tv') return Boolean(season && episode);
  return true;
}
