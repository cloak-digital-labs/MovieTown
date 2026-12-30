let csrfToken = null;

async function getCsrfToken() {
  if (csrfToken) return csrfToken;
  const response = await fetch('/api/auth/csrf', { credentials: 'include' });
  const data = await response.json().catch(() => ({}));
  csrfToken = data.csrfToken || null;
  return csrfToken;
}

export async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  let body = options.body;
  if (body && typeof body !== 'string' && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(body);
  }
  if (options.method && !['GET', 'HEAD'].includes(options.method.toUpperCase())) {
    const token = await getCsrfToken();
    if (token) headers.set('x-csrf-token', token);
  }
  const response = await fetch(path, { ...options, body, headers, credentials: 'include' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export const mediaPath = (item) => `/title/${item.mediaType || item.media_type || 'movie'}/${item.tmdbId || item.id}`;
export const watchPath = (item, seasonNumber, episodeNumber) => {
  const base = `/watch/${item.mediaType || 'movie'}/${item.tmdbId || item.id}`;
  return seasonNumber !== undefined && seasonNumber !== null ? `${base}?season=${seasonNumber}&episode=${episodeNumber || 1}` : base;
};
export const formatRuntime = (minutes) => minutes ? `${Math.floor(minutes / 60)}h ${minutes % 60 ? `${minutes % 60}m` : ''}`.trim() : '';
export const formatDate = (date) => date ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(date)) : '';
