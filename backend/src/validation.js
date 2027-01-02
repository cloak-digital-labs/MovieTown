import { z } from 'zod';
import { badRequest } from './errors.js';

export const MAX_TMDB_ID = 2147483647;
export const MAX_SEASON_OR_EPISODE = 999;

const email = z.string().trim().toLowerCase().max(254).email('Enter a valid email address.');
const password = z.string().min(10, 'Password must be at least 10 characters.').max(128, 'Password is too long.');
const mediaType = z.enum(['movie', 'tv']);
const tmdbId = z.number().int().positive().max(MAX_TMDB_ID);
const title = z.string().trim().min(1, 'Title is required.').max(200);
const posterPath = z
  .string()
  .trim()
  .max(255)
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email,
  password,
}).strict();

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
}).strict();

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
}).strict();

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: password,
}).strict();

const resetToken = z.string().trim().min(32, 'Reset token is invalid.').max(128, 'Reset token is invalid.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Reset token is invalid.');

export const forgotPasswordSchema = z.object({
  email,
}).strict();

export const resetTokenSchema = z.object({
  token: resetToken,
}).strict();

export const resetPasswordSchema = z.object({
  token: resetToken,
  newPassword: password,
  confirmPassword: z.string().min(1, 'Confirm your new password.').max(128),
}).strict().superRefine((value, ctx) => {
  if (value.newPassword !== value.confirmPassword) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Passwords do not match.', path: ['confirmPassword'] });
  }
});

export const watchlistItemSchema = z.object({
  tmdbId,
  mediaType,
  title,
  posterPath,
}).strict();

export const historyItemSchema = z.object({
  tmdbId,
  mediaType,
  title,
  posterPath,
  seasonNumber: z.number().int().min(1).max(MAX_SEASON_OR_EPISODE).nullable().optional(),
  episodeNumber: z.number().int().min(1).max(MAX_SEASON_OR_EPISODE).nullable().optional(),
  progressSeconds: z.number().finite().min(0).max(1000000).optional(),
  durationSeconds: z.number().finite().min(0).max(1000000).optional(),
}).strict().superRefine((value, ctx) => {
  const hasSeason = value.seasonNumber !== undefined && value.seasonNumber !== null;
  const hasEpisode = value.episodeNumber !== undefined && value.episodeNumber !== null;
  if (value.mediaType === 'tv' && (hasSeason !== hasEpisode)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Season and episode numbers must be provided together.', path: ['seasonNumber'] });
  }
  if (value.mediaType === 'movie' && (hasSeason || hasEpisode)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Movies do not have season or episode numbers.', path: ['seasonNumber'] });
  }
});

export const listQuerySchema = z.object({
  type: mediaType.catch('movie'),
  category: z.enum(['trending', 'popular', 'top_rated', 'upcoming', 'now_playing', 'on_the_air']).catch('popular'),
  page: z.coerce.number().int().min(1).max(500).catch(1),
});

export const discoverQuerySchema = z.object({
  type: mediaType.catch('movie'),
  page: z.coerce.number().int().min(1).max(500).catch(1),
  genre: z.string().regex(/^\d{1,6}$/).optional().catch(undefined),
  language: z.string().regex(/^[a-z]{2}$/).optional().catch(undefined),
  year: z.string().regex(/^(19|20)\d{2}$/).optional().catch(undefined),
  sort: z.enum(['popular', 'top_rated', 'newest']).catch('popular'),
  provider: z.string().regex(/^[a-z0-9-]{1,30}$/).optional().catch(undefined),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Enter a search term.').max(100),
  type: z.enum(['multi', 'movie', 'tv']).catch('multi'),
  page: z.coerce.number().int().min(1).max(500).catch(1),
});

export const mediaParamSchema = z.object({
  mediaType,
  id: z.coerce.number().int().positive().max(MAX_TMDB_ID),
});

export const seasonParamsSchema = z.object({
  id: z.coerce.number().int().positive().max(MAX_TMDB_ID),
  seasonNumber: z.coerce.number().int().min(1).max(MAX_SEASON_OR_EPISODE),
});

export const providerIdParamSchema = z.object({
  providerId: z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/),
});

export const providerToggleSchema = z.object({
  enabled: z.boolean(),
}).strict();

export const adminUserIdParamSchema = z.object({
  userId: z.string().uuid(),
});

export const adBypassSchema = z.object({
  adBypass: z.boolean(),
}).strict();

export const resolveQuerySchema = z.object({
  providerId: z.string().trim().min(1).max(60),
  mediaType,
  tmdbId: z.coerce.number().int().positive().max(MAX_TMDB_ID),
  season: z.coerce.number().int().min(1).max(MAX_SEASON_OR_EPISODE).optional(),
  episode: z.coerce.number().int().min(1).max(MAX_SEASON_OR_EPISODE).optional(),
  videoKey: z.string().regex(/^[A-Za-z0-9_-]{11}$/).optional(),
});

export function parseWith(schema, data, message = 'Some fields are invalid.') {
  const result = schema.safeParse(data);
  if (!result.success) {
    const first = result.error.issues[0];
    const field = first?.path?.length ? `${first.path.join('.')}: ` : '';
    throw badRequest(`${field}${first?.message || message}`, 'VALIDATION_ERROR');
  }
  return result.data;
}

export async function readJson(c) {
  const contentLength = Number(c.req.header('content-length') || 0);
  if (contentLength > 32768) throw badRequest('Request body is too large.', 'BODY_TOO_LARGE');
  try {
    return await c.req.json();
  } catch {
    throw badRequest('Request body must be valid JSON.', 'INVALID_JSON');
  }
}

export async function parseBody(c, schema) {
  return parseWith(schema, await readJson(c));
}
