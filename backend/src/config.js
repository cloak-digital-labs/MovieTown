import { PROVIDER_BY_ID } from './embeds/provider-config.js';
import { readProviderOverrides } from './embeds/state.js';

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function parseBoolean(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return !['false', '0', 'no', 'off'].includes(String(value).trim().toLowerCase());
}

function parsePositiveInt(value, fallback, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(Math.floor(parsed), max);
}

/**
 * Normalises Worker environment bindings into one plain config object.
 * Secrets stay server-side and are never serialised to clients.
 */
export function getConfig(env = {}, providerOverrides = {}) {
  const environment = env.ENVIRONMENT || 'development';
  const isProduction = environment === 'production';
  const appOrigin = String(env.APP_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const configuredOrigins = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const allowedOrigins = configuredOrigins.length
    ? configuredOrigins
    : isProduction
      ? [appOrigin]
      : [...new Set([appOrigin, ...DEFAULT_DEV_ORIGINS])];

  const providerFlags = {
    videasy: parseBoolean(env.EMBED_VIDEASY_ENABLED, true),
    vidsrc: parseBoolean(env.EMBED_VIDSRC_ENABLED, true),
    vidnest: parseBoolean(env.EMBED_VIDNEST_ENABLED, true),
    'youtube-trailer': parseBoolean(env.EMBED_YOUTUBE_TRAILER_ENABLED, true),
    cinesrc: parseBoolean(env.EMBED_CINESRC_ENABLED, true),
    vidstuck: parseBoolean(env.EMBED_VIDSTUCK_ENABLED, true),
    vidfast: parseBoolean(env.EMBED_VIDFAST_ENABLED, true),
    vidlink: parseBoolean(env.EMBED_VIDLINK_ENABLED, true),
    vidy: parseBoolean(env.EMBED_VIDY_ENABLED, true),
    vidzee: parseBoolean(env.EMBED_VIDZEE_ENABLED, true),
  };
  for (const [providerId, enabled] of Object.entries(providerOverrides || {})) {
    if (PROVIDER_BY_ID.has(providerId) && typeof enabled === 'boolean') providerFlags[providerId] = enabled;
  }

  return {
    environment,
    isProduction,
    redisKeyPrefix: isProduction ? 'movietown:prod' : 'movietown:dev',
    appOrigin,
    allowedOrigins,
    tmdbToken: env.TMDB_READ_ACCESS_TOKEN || '',
    tmdbApiKey: env.TMDB_API_KEY || '',
    tmdbLanguage: env.TMDB_LANGUAGE || 'en-US',
    tmdbRegion: env.TMDB_REGION || 'IN',
    tmdbTimeoutMs: parsePositiveInt(env.TMDB_TIMEOUT_MS, 8000, 25000),
    sessionTtlMs: parsePositiveInt(env.SESSION_TTL_SECONDS, 604800, 2592000) * 1000,
    csrfTtlSeconds: 86400,
    rateLimitWindowMs: parsePositiveInt(env.RATE_LIMIT_WINDOW_SECONDS, 900, 3600) * 1000,
    rateLimitMaxLogin: parsePositiveInt(env.RATE_LIMIT_MAX_LOGIN, 10, 1000),
    rateLimitMaxRegister: parsePositiveInt(env.RATE_LIMIT_MAX_REGISTER, 5, 1000),
    rateLimitMaxPassword: parsePositiveInt(env.RATE_LIMIT_MAX_PASSWORD, 5, 1000),
    rateLimitMaxSearch: parsePositiveInt(env.RATE_LIMIT_MAX_SEARCH, 60, 5000),
    rateLimitMaxCatalog: parsePositiveInt(env.RATE_LIMIT_MAX_CATALOG, 300, 10000),
    rateLimitMaxResolve: parsePositiveInt(env.RATE_LIMIT_MAX_RESOLVE, 60, 5000),
    rateLimitMaxAdmin: parsePositiveInt(env.RATE_LIMIT_MAX_ADMIN, 120, 5000),
    redisEnabled: parseBoolean(env.REDIS_ENABLED, false),
    upstashRedisRestUrl: env.UPSTASH_REDIS_REST_URL || '',
    upstashRedisRestToken: env.UPSTASH_REDIS_REST_TOKEN || '',
    redisTimeoutMs: parsePositiveInt(env.REDIS_TIMEOUT_MS, 250, 500),
    providerFlags,
    // Password reset. Defaults: 30-minute single-use links (capped at 30
    // minutes), 5 requests per IP and 3 per email address per rate-limit
    // window, 10 reset attempts and 30 token validations per IP.
    passwordResetTtlMs: parsePositiveInt(env.PASSWORD_RESET_TTL_MINUTES, 30, 30) * 60 * 1000,
    rateLimitMaxForgotPassword: parsePositiveInt(env.RATE_LIMIT_MAX_FORGOT_PASSWORD, 5, 1000),
    rateLimitMaxForgotEmail: parsePositiveInt(env.RATE_LIMIT_MAX_FORGOT_EMAIL, 3, 1000),
    rateLimitMaxResetPassword: parsePositiveInt(env.RATE_LIMIT_MAX_RESET_PASSWORD, 10, 1000),
    rateLimitMaxResetValidate: parsePositiveInt(env.RATE_LIMIT_MAX_RESET_VALIDATE, 30, 1000),
    // Transactional email (Resend HTTP API). Empty values mean email delivery
    // is not configured; password reset then fails honestly with
    // EMAIL_NOT_CONFIGURED instead of pretending an email was sent.
    resendApiKey: env.RESEND_API_KEY || '',
    emailFrom: env.EMAIL_FROM || '',
    emailReplyTo: env.EMAIL_REPLY_TO || '',
    emailTimeoutMs: parsePositiveInt(env.EMAIL_TIMEOUT_MS, 10000, 30000),
  };
}

/**
 * Request-time config that merges durable admin provider toggles over the
 * environment defaults. Used only by provider/admin-provider routes.
 */
export async function getRuntimeConfig(env = {}) {
  const overrides = await readProviderOverrides(env);
  return getConfig(env, overrides);
}
