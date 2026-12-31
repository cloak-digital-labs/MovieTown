export const LANGUAGES = [
  { code: 'pa', label: 'Punjabi' },
  { code: 'hi', label: 'Hindi (Bollywood)' },
  { code: 'en', label: 'English (Hollywood)' },
  { code: 'te', label: 'Telugu' },
  { code: 'ta', label: 'Tamil' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'kn', label: 'Kannada' },
  { code: 'ko', label: 'Korean' },
  { code: 'ja', label: 'Japanese' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
];

export const OTT_FILTERS = [
  { id: 'netflix', label: 'Netflix' },
  { id: 'prime', label: 'Prime Video' },
  { id: 'hotstar', label: 'Disney+ Hotstar' },
  { id: 'zee5', label: 'ZEE5' },
];

export const SORT_OPTIONS = [
  { id: 'popular', label: 'Most Popular' },
  { id: 'top_rated', label: 'Top Rated' },
  { id: 'newest', label: 'Newest' },
];

export function formatRuntime(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours <= 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}

export function formatDate(dateString) {
  if (!dateString) return null;
  const date = new Date(`${dateString}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(date);
}

export function formatDateTime(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}

export function languageLabel(code) {
  return LANGUAGES.find((language) => language.code === code)?.label || code?.toUpperCase() || null;
}

export function episodeLabel(item) {
  if (!item) return '';
  if (item.mediaType === 'tv' && item.seasonNumber && item.episodeNumber) {
    return `S${item.seasonNumber} · E${item.episodeNumber}`;
  }
  return '';
}

export function progressPercent(progressSeconds, durationSeconds) {
  if (!Number.isFinite(progressSeconds) || !Number.isFinite(durationSeconds) || durationSeconds <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((progressSeconds / durationSeconds) * 100)));
}
