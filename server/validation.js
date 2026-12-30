import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128)
    .regex(/[A-Za-z]/, 'Include at least one letter')
    .regex(/[0-9]/, 'Include at least one number'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});

export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email() });
export const resetSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  otp: z.string().trim().regex(/^\d{6}$/),
  password: z.string().min(8).max(128).regex(/[A-Za-z]/).regex(/[0-9]/),
});
export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  avatarUrl: z.string().url().max(1000).optional().nullable(),
  favoriteGenres: z.array(z.number().int()).max(12).optional(),
});
export const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128).regex(/[A-Za-z]/).regex(/[0-9]/),
});
export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(160),
  subject: z.string().trim().min(2).max(120),
  message: z.string().trim().min(10).max(3000),
});
export const embedSchema = z.object({
  name: z.string().trim().min(2).max(80),
  url: z.string().url().refine((value) => /^https:\/\//.test(value), 'Embed URL must use HTTPS'),
  priority: z.coerce.number().int().min(-1000).max(1000).default(0),
  active: z.boolean().default(true),
});
export const progressSchema = z.object({
  tmdbId: z.coerce.number().int().positive(),
  mediaType: z.enum(['movie', 'tv']),
  title: z.string().trim().min(1).max(200),
  posterPath: z.string().max(1000).optional().nullable(),
  seasonNumber: z.coerce.number().int().min(0).optional().nullable(),
  episodeNumber: z.coerce.number().int().min(1).optional().nullable(),
  positionSeconds: z.coerce.number().min(0).max(86400 * 7),
  durationSeconds: z.coerce.number().min(0).max(86400 * 7),
  completed: z.boolean().optional().default(false),
});

export function parseBody(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    const error = new Error(result.error.issues[0]?.message || 'Invalid input');
    error.status = 400;
    throw error;
  }
  return result.data;
}
