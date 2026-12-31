const PRODUCTION_API_FALLBACK = 'https://api.movietown.info/api';

function normalizeApiBase(value) {
  const trimmed = String(value || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (!url.pathname || url.pathname === '/') return `${url.origin}/api`;
      return trimmed;
    } catch {
      return trimmed;
    }
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

function resolveApiBase() {
  const configured = normalizeApiBase(import.meta.env.VITE_API_BASE_URL);
  if (configured) return configured;
  const isLocal = typeof window !== 'undefined'
    && ['localhost', '127.0.0.1'].includes(window.location.hostname);
  return import.meta.env.PROD && !isLocal ? PRODUCTION_API_FALLBACK : '/api';
}

const API_BASE = resolveApiBase();

export class ApiError extends Error {
  constructor(message, status = 0, code = 'ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

let csrfToken = null;
let csrfPromise = null;
const inFlight = new Map();
const responseCache = new Map();

async function fetchCsrfToken() {
  if (csrfToken) return csrfToken;
  if (!csrfPromise) {
    csrfPromise = fetch(`${API_BASE}/auth/csrf`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) throw new ApiError('Unable to initialize a secure session.', response.status, 'CSRF_INIT_FAILED');
        const data = await response.json();
        if (!data?.csrfToken) throw new ApiError('Unable to initialize a secure session.', response.status, 'CSRF_INIT_FAILED');
        csrfToken = data.csrfToken;
        return csrfToken;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

export function clearApiCache() {
  responseCache.clear();
}

export async function apiRequest(path, {
  method = 'GET',
  body,
  signal,
  timeoutMs = 15000,
  retryCsrf = true,
  cacheMs = 0,
} = {}) {
  const upper = method.toUpperCase();
  const mutating = !['GET', 'HEAD'].includes(upper);
  const cacheKey = `${upper}:${path}`;

  if (!mutating && cacheMs > 0) {
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    if (cached) responseCache.delete(cacheKey);
  }

  if (!mutating && inFlight.has(cacheKey)) return inFlight.get(cacheKey);

  const run = async () => {
    if (mutating) await fetchCsrfToken();

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', onAbort, { once: true });
    }

    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (mutating && csrfToken) headers['X-CSRF-Token'] = csrfToken;

    try {
      const response = await fetch(`${API_BASE}${path}`, {
        method: upper,
        credentials: 'include',
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const text = await response.text();
      let data = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = null;
        }
      }

      if (!response.ok) {
        if (response.status === 403 && data?.code === 'CSRF_INVALID' && mutating && retryCsrf) {
          csrfToken = null;
          await fetchCsrfToken();
          return apiRequest(path, { method, body, signal, timeoutMs, retryCsrf: false, cacheMs });
        }
        throw new ApiError(data?.error || `Request failed (${response.status}).`, response.status, data?.code || 'REQUEST_FAILED');
      }

      if (!mutating && cacheMs > 0) {
        responseCache.set(cacheKey, { value: data, expiresAt: Date.now() + cacheMs });
        if (responseCache.size > 120) {
          const oldest = responseCache.keys().next().value;
          if (oldest) responseCache.delete(oldest);
        }
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error?.name === 'AbortError') {
        if (signal?.aborted) throw error;
        throw new ApiError('The request timed out. Please try again.', 408, 'TIMEOUT');
      }
      throw new ApiError('Unable to reach the MovieTown API. Check your connection and try again.', 0, 'NETWORK_ERROR');
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
  };

  if (mutating) return run();

  const promise = run().finally(() => {
    inFlight.delete(cacheKey);
  });
  inFlight.set(cacheKey, promise);
  return promise;
}

export const api = {
  get(path, options = {}) {
    return apiRequest(path, { ...options, method: 'GET' });
  },
  post(path, body, options = {}) {
    return apiRequest(path, { ...options, method: 'POST', body });
  },
  put(path, body, options = {}) {
    return apiRequest(path, { ...options, method: 'PUT', body });
  },
  patch(path, body, options = {}) {
    return apiRequest(path, { ...options, method: 'PATCH', body });
  },
  delete(path, options = {}) {
    return apiRequest(path, { ...options, method: 'DELETE' });
  },
};

const IMAGE_SIZES = {
  w92: ['w92', 'w185'],
  w154: ['w154', 'w300'],
  w185: ['w185', 'w342'],
  w300: ['w300', 'w500'],
  w342: ['w342', 'w500', 'w780'],
  w500: ['w500', 'w780', 'w1280'],
  w780: ['w780', 'w1280'],
  w1280: ['w780', 'w1280'],
};

const IMAGE_WIDTHS = {
  w92: 92,
  w154: 154,
  w185: 185,
  w300: 300,
  w342: 342,
  w500: 500,
  w780: 780,
  w1280: 1280,
};

export function imageUrl(path, size = 'w500') {
  if (!path || typeof path !== 'string' || !/^\/[A-Za-z0-9._-]+$/.test(path)) return null;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function imageSrcSet(path, size = 'w500') {
  if (!path || typeof path !== 'string' || !/^\/[A-Za-z0-9._-]+$/.test(path)) return null;
  const candidates = IMAGE_SIZES[size] || [size];
  return candidates
    .filter((candidate) => IMAGE_WIDTHS[candidate])
    .map((candidate) => `${imageUrl(path, candidate)} ${IMAGE_WIDTHS[candidate]}w`)
    .join(', ');
}

export function titlePath(item) {
  return `/title/${item.mediaType}/${item.id}`;
}

export function watchPath(item, season = null, episode = null) {
  if (item.mediaType === 'tv') {
    const s = season || item.seasonNumber || 1;
    const e = episode || item.episodeNumber || 1;
    return `/watch/tv/${item.id}?season=${s}&episode=${e}`;
  }
  return `/watch/movie/${item.id}`;
}
