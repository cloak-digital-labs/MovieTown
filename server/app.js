import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from './db.js';
import { getEnv } from './config.js';
import { createSession, destroySession, optionalAuth, requireRole, safeUser } from './auth.js';
import { ensureCsrfCookie, csrfProtection, getSessionToken, hashPassword, hashToken, loginRateLimit, randomOtp, verifyPassword } from './security.js';
import { contactSchema, embedSchema, forgotSchema, loginSchema, parseBody, passwordSchema, profileSchema, registerSchema, resetSchema, progressSchema } from './validation.js';
import { sendPasswordOtp } from './mailer.js';
import { getBrowse, getDetails, getGenres, getHome, getSeason, tmdbConfigured } from './tmdb.js';

const app = new Hono();
const env = getEnv;
const watchlistSchema = z.object({
  tmdbId: z.coerce.number().int().positive(),
  mediaType: z.enum(['movie', 'tv']),
  title: z.string().trim().min(1).max(200),
  posterPath: z.string().max(1000).optional().nullable(),
});
const mediaType = (value) => value === 'tv' ? 'tv' : 'movie';
const origin = (c) => env().APP_URL && !String(env().APP_URL).includes('example') ? env().APP_URL : new URL(c.req.url).origin;
const xmlEscape = (value) => String(value).replace(/[<>&'"]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[char]));

app.use('/api/*', async (c, next) => {
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'SAMEORIGIN');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  await next();
});
app.use('/api/*', optionalAuth);
app.use('/api/*', csrfProtection);

app.get('/api/health', async (c) => {
  await prisma.$queryRaw`SELECT 1`;
  return c.json({ status: 'ok', catalog: tmdbConfigured() ? 'tmdb' : 'demo', database: 'ok' });
});
app.get('/api/auth/csrf', (c) => c.json({ csrfToken: ensureCsrfCookie(c) }));

app.post('/api/auth/register', async (c) => {
  const input = parseBody(registerSchema, await c.req.json());
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) return c.json({ error: 'An account with this email already exists.' }, 409);
  const { password, ...userData } = input;
  const user = await prisma.user.create({
    data: { ...userData, passwordHash: await hashPassword(password) },
  });
  await createSession(c, user);
  return c.json({ user: safeUser(user) }, 201);
});
app.post('/api/auth/login', loginRateLimit, async (c) => {
  const input = parseBody(loginSchema, await c.req.json());
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const valid = user && await verifyPassword(input.password, user.passwordHash);
  if (!valid) return c.json({ error: 'Email or password is incorrect.' }, 401);
  await createSession(c, user);
  return c.json({ user: safeUser(user) });
});
app.post('/api/auth/logout', async (c) => {
  await destroySession(c);
  return c.json({ ok: true });
});
app.get('/api/auth/me', (c) => c.json({ user: safeUser(c.get('user')) }));

app.patch('/api/auth/profile', requireRole('USER', 'ADMIN', 'SUPER_ADMIN'), async (c) => {
  const input = parseBody(profileSchema, await c.req.json());
  const user = await prisma.user.update({ where: { id: c.get('user').id }, data: input });
  return c.json({ user: safeUser(user) });
});

app.post('/api/auth/change-password', requireRole('USER', 'ADMIN', 'SUPER_ADMIN'), async (c) => {
  const input = parseBody(passwordSchema, await c.req.json());
  const user = await prisma.user.findUnique({ where: { id: c.get('user').id } });
  if (!user || !await verifyPassword(input.currentPassword, user.passwordHash)) return c.json({ error: 'Current password is incorrect.' }, 400);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(input.newPassword) } });
  const currentToken = getSessionToken(c);
  const currentHash = currentToken ? await hashToken(currentToken) : null;
  await prisma.session.deleteMany({ where: { userId: user.id, ...(currentHash ? { NOT: { tokenHash: currentHash } } : {}) } }).catch(() => {});
  return c.json({ ok: true });
});

app.post('/api/auth/forgot', async (c) => {
  const { email } = parseBody(forgotSchema, await c.req.json());
  const user = await prisma.user.findUnique({ where: { email } });
  let devOtp;
  if (user) {
    const otp = randomOtp();
    await prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } });
    await prisma.passwordReset.create({
      data: { userId: user.id, codeHash: await hashToken(otp), expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
    });
    const delivery = await sendPasswordOtp({ email: user.email, name: user.name, otp });
    devOtp = delivery.devOtp;
  }
  return c.json({ message: 'If an account exists for that email, a reset code has been sent.', ...(devOtp ? { devOtp } : {}) });
});

app.post('/api/auth/reset', async (c) => {
  const input = parseBody(resetSchema, await c.req.json());
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const reset = user ? await prisma.passwordReset.findFirst({
    where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  }) : null;
  if (!reset || reset.codeHash !== await hashToken(input.otp)) return c.json({ error: 'That reset code is invalid or has expired.' }, 400);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(input.password) } });
  await prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  return c.json({ ok: true, message: 'Password updated. You can now sign in.' });
});

app.get('/api/catalog/genres', async (c) => {
  c.header('Cache-Control', 'public, max-age=300');
  return c.json({ genres: await getGenres() });
});

app.get('/api/catalog/home', async (c) => {
  const home = await getHome();
  const user = c.get('user');
  let continueWatching = [];
  let watchlistCount = 0;
  if (user) {
    [continueWatching, watchlistCount] = await Promise.all([
      prisma.playbackProgress.findMany({ where: { userId: user.id, completed: false }, orderBy: { updatedAt: 'desc' }, take: 10 }),
      prisma.watchlistItem.count({ where: { userId: user.id } }),
    ]);
  }
  c.header('Cache-Control', user ? 'private, no-cache' : 'public, max-age=60');
  return c.json({ ...home, continueWatching, watchlistCount });
});

app.get('/api/catalog/browse', async (c) => {
  const query = c.req.query();
  const result = await getBrowse({
    type: query.type || 'movie', query: query.q || query.query || '', page: Math.max(1, Number(query.page) || 1),
    genre: query.genre, year: query.year, language: query.language, rating: query.rating, sort: query.sort,
  });
  c.header('Cache-Control', 'public, max-age=60');
  return c.json(result);
});

app.get('/api/embed/sources', async (c) => {
  const sources = await prisma.embedSource.findMany({ where: { active: true }, orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }] });
  return c.json({ sources });
});

app.get('/api/tmdb/tv/:id/seasons/:seasonNumber', async (c) => {
  const season = await getSeason('tv', c.req.param('id'), c.req.param('seasonNumber'));
  if (!season) return c.json({ error: 'Season not found.' }, 404);
  return c.json({ season });
});
app.get('/api/tmdb/:mediaType/:id', async (c) => {
  const type = c.req.param('mediaType');
  if (!['movie', 'tv'].includes(type)) return c.json({ error: 'Invalid media type.' }, 400);
  const item = await getDetails(type, c.req.param('id'));
  if (!item) return c.json({ error: 'Title not found.' }, 404);
  c.header('Cache-Control', 'public, max-age=300');
  return c.json({ item });
});

app.get('/api/user/watchlist', requireRole('USER', 'ADMIN', 'SUPER_ADMIN'), async (c) => {
  const items = await prisma.watchlistItem.findMany({ where: { userId: c.get('user').id }, orderBy: { createdAt: 'desc' } });
  return c.json({ items });
});
app.post('/api/user/watchlist', requireRole('USER', 'ADMIN', 'SUPER_ADMIN'), async (c) => {
  const input = parseBody(watchlistSchema, await c.req.json());
  const item = await prisma.watchlistItem.upsert({
    where: { userId_tmdbId_mediaType: { userId: c.get('user').id, tmdbId: input.tmdbId, mediaType: input.mediaType } },
    update: { title: input.title, posterPath: input.posterPath },
    create: { ...input, userId: c.get('user').id },
  });
  return c.json({ item }, 201);
});
app.delete('/api/user/watchlist/:tmdbId/:mediaType', requireRole('USER', 'ADMIN', 'SUPER_ADMIN'), async (c) => {
  await prisma.watchlistItem.deleteMany({ where: { userId: c.get('user').id, tmdbId: Number(c.req.param('tmdbId')), mediaType: mediaType(c.req.param('mediaType')) } });
  return c.json({ ok: true });
});

app.get('/api/user/history', requireRole('USER', 'ADMIN', 'SUPER_ADMIN'), async (c) => {
  const items = await prisma.viewHistory.findMany({ where: { userId: c.get('user').id }, orderBy: { viewedAt: 'desc' }, take: 50 });
  return c.json({ items });
});
app.post('/api/user/history', requireRole('USER', 'ADMIN', 'SUPER_ADMIN'), async (c) => {
  const input = parseBody(watchlistSchema, await c.req.json());
  const item = await prisma.viewHistory.create({ data: { ...input, userId: c.get('user').id } });
  return c.json({ item }, 201);
});
app.get('/api/user/continue', requireRole('USER', 'ADMIN', 'SUPER_ADMIN'), async (c) => {
  const items = await prisma.playbackProgress.findMany({ where: { userId: c.get('user').id, completed: false }, orderBy: { updatedAt: 'desc' }, take: 50 });
  return c.json({ items });
});
app.put('/api/user/progress', requireRole('USER', 'ADMIN', 'SUPER_ADMIN'), async (c) => {
  const input = parseBody(progressSchema, await c.req.json());
  const where = { userId: c.get('user').id, tmdbId: input.tmdbId, mediaType: input.mediaType, seasonNumber: input.seasonNumber ?? null, episodeNumber: input.episodeNumber ?? null };
  const existing = await prisma.playbackProgress.findFirst({ where });
  const data = { ...input, seasonNumber: input.seasonNumber ?? null, episodeNumber: input.episodeNumber ?? null };
  const item = existing
    ? await prisma.playbackProgress.update({ where: { id: existing.id }, data })
    : await prisma.playbackProgress.create({ data: { ...data, userId: c.get('user').id } });
  return c.json({ item });
});

app.post('/api/contact', async (c) => {
  const input = parseBody(contactSchema, await c.req.json());
  const message = await prisma.contactMessage.create({ data: { ...input, userId: c.get('user')?.id || null } });
  return c.json({ message: 'Thanks for reaching out. Our team will get back to you.', id: message.id }, 201);
});

// Admin: analytics are derived from persisted user and viewing data.
app.get('/api/admin/analytics', requireRole('ADMIN', 'SUPER_ADMIN'), async (c) => {
  const [totalUsers, totalViews, totalWatchlist, totalMessages, users, history] = await Promise.all([
    prisma.user.count(), prisma.viewHistory.count(), prisma.watchlistItem.count(), prisma.contactMessage.count(),
    prisma.user.findMany({ select: { createdAt: true } }),
    prisma.viewHistory.findMany({ select: { tmdbId: true, mediaType: true, title: true, posterPath: true, viewedAt: true } }),
  ]);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(); date.setUTCHours(0, 0, 0, 0); date.setUTCDate(date.getUTCDate() - (6 - index));
    return date;
  });
  const key = (date) => date.toISOString().slice(0, 10);
  const watchActivity = days.map((date) => ({ date: key(date), views: history.filter((item) => key(new Date(item.viewedAt)) === key(date)).length }));
  const userGrowth = days.map((date) => ({ date: key(date), users: users.filter((item) => key(new Date(item.createdAt)) <= key(date)).length }));
  const popular = new Map();
  history.forEach((item) => {
    const id = `${item.mediaType}-${item.tmdbId}`;
    const current = popular.get(id) || { ...item, views: 0 };
    current.views += 1; popular.set(id, current);
  });
  const popularContent = [...popular.values()].sort((a, b) => b.views - a.views).slice(0, 8);
  return c.json({ totals: { users: totalUsers, views: totalViews, watchlist: totalWatchlist, messages: totalMessages }, watchActivity, userGrowth, popularContent });
});

app.get('/api/admin/users', requireRole('ADMIN', 'SUPER_ADMIN'), async (c) => {
  const users = await prisma.user.findMany({ orderBy: { createdAt: 'desc' }, include: { _count: { select: { watchlist: true, history: true } } } });
  return c.json({ users: users.map((user) => ({ ...safeUser(user), _count: user._count })) });
});
app.delete('/api/admin/users/:id', requireRole('SUPER_ADMIN'), async (c) => {
  if (c.req.param('id') === c.get('user').id) return c.json({ error: 'You cannot delete your own administrator account.' }, 400);
  await prisma.user.delete({ where: { id: c.req.param('id') } });
  return c.json({ ok: true });
});
app.patch('/api/admin/users/:id/role', requireRole('SUPER_ADMIN'), async (c) => {
  const { role } = parseBody(z.object({ role: z.enum(['USER', 'ADMIN', 'SUPER_ADMIN']) }), await c.req.json());
  if (c.req.param('id') === c.get('user').id && role !== 'SUPER_ADMIN') return c.json({ error: 'You cannot remove your own super admin role.' }, 400);
  const user = await prisma.user.update({ where: { id: c.req.param('id') }, data: { role } });
  return c.json({ user: safeUser(user) });
});

app.get('/api/admin/embed-sources', requireRole('ADMIN', 'SUPER_ADMIN'), async (c) => {
  return c.json({ sources: await prisma.embedSource.findMany({ orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }] }) });
});
function validateEmbedUrl(value) {
  const url = new URL(value);
  const allowed = new Set((env().ALLOWED_EMBED_HOSTS || 'www.youtube.com,youtube.com,www.youtube-nocookie.com,youtube-nocookie.com,player.vimeo.com,vimeo.com,storage.googleapis.com,interactive-examples.mdn.mozilla.net,media.w3.org').split(','));
  if (url.protocol !== 'https:' || url.username || url.password || !allowed.has(url.hostname)) throw Object.assign(new Error('Use an HTTPS URL from an authorized embed provider.'), { status: 400 });
}
app.post('/api/admin/embed-sources', requireRole('ADMIN', 'SUPER_ADMIN'), async (c) => {
  const input = parseBody(embedSchema, await c.req.json());
  validateEmbedUrl(input.url);
  const source = await prisma.embedSource.create({ data: input });
  return c.json({ source }, 201);
});
app.patch('/api/admin/embed-sources/:id', requireRole('ADMIN', 'SUPER_ADMIN'), async (c) => {
  const input = parseBody(embedSchema.partial(), await c.req.json());
  if (input.url) validateEmbedUrl(input.url);
  const source = await prisma.embedSource.update({ where: { id: c.req.param('id') }, data: input });
  return c.json({ source });
});
app.delete('/api/admin/embed-sources/:id', requireRole('SUPER_ADMIN'), async (c) => {
  await prisma.embedSource.delete({ where: { id: c.req.param('id') } });
  return c.json({ ok: true });
});

app.get('/api/admin/contact', requireRole('ADMIN', 'SUPER_ADMIN'), async (c) => {
  const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, include: { user: { select: { name: true, email: true } } } });
  return c.json({ messages });
});
app.patch('/api/admin/contact/:id/read', requireRole('ADMIN', 'SUPER_ADMIN'), async (c) => {
  const { read } = parseBody(z.object({ read: z.boolean() }), await c.req.json());
  const message = await prisma.contactMessage.update({ where: { id: c.req.param('id') }, data: { read } });
  return c.json({ message });
});

app.get('/robots.txt', (c) => {
  c.header('Content-Type', 'text/plain; charset=utf-8');
  return c.text(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin/\nDisallow: /profile/\nDisallow: /watch/\n\nSitemap: ${origin(c)}/sitemap.xml\n`);
});
app.get('/sitemap.xml', async (c) => {
  const base = origin(c);
  const home = await getHome();
  const paths = ['', '/movies', '/tv', '/genres', '/search', '/about', '/contact', '/faq', '/terms', '/privacy'];
  const titles = [...(home.trending || []), ...(home.popularTv || [])].slice(0, 24);
  const urls = [...paths.map((path) => `${base}${path || '/'}`), ...titles.map((item) => `${base}/title/${item.mediaType}/${item.id}`)];
  c.header('Content-Type', 'application/xml; charset=utf-8');
  return c.text(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((url) => `<url><loc>${xmlEscape(url)}</loc></url>`).join('')}</urlset>`);
});

app.all('/api/*', (c) => c.json({ error: 'API route not found.' }, 404));
app.onError((error, c) => {
  const status = error.status || 500;
  if (status >= 500) console.error('MovieTown API error:', { name: error.name || 'Error', code: error.code || null });
  return c.json({ error: status >= 500 && env().NODE_ENV === 'production' ? 'Something went wrong. Please try again.' : error.message || 'Something went wrong.' }, status);
});

export default app;
