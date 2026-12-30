import { prisma } from './db.js';
import { clearSessionCookie, getSessionToken, hashToken, safeUser, setSessionCookie } from './security.js';

export async function getSessionUser(c) {
  const token = getSessionToken(c);
  if (!token) return null;
  const tokenHash = await hashToken(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt <= new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    clearSessionCookie(c);
    return null;
  }
  if (Date.now() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
    await prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  }
  return session.user;
}

export async function optionalAuth(c, next) {
  try {
    c.set('user', await getSessionUser(c));
  } catch (error) {
    console.error('Session lookup failed:', error.message);
    c.set('user', null);
  }
  await next();
}

export async function requireAuth(c, next) {
  if (!c.get('user')) return c.json({ error: 'Please sign in to continue.' }, 401);
  await next();
}

export function requireRole(...roles) {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) return c.json({ error: 'Please sign in to continue.' }, 401);
    if (!roles.includes(user.role)) return c.json({ error: 'You do not have permission to access this resource.' }, 403);
    await next();
  };
}

export async function createSession(c, user) {
  const token = crypto.getRandomValues(new Uint8Array(32)).reduce(
    (value, byte) => value + byte.toString(16).padStart(2, '0'), '',
  );
  const tokenHash = await hashToken(token);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await prisma.session.create({ data: { tokenHash, userId: user.id, expiresAt } });
  setSessionCookie(c, token);
}

export async function destroySession(c) {
  const token = getSessionToken(c);
  if (token) {
    const tokenHash = await hashToken(token);
    await prisma.session.deleteMany({ where: { tokenHash } }).catch(() => {});
  }
  clearSessionCookie(c);
}

export { safeUser };
