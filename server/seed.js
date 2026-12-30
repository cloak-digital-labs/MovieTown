import { prisma } from './db.js';
import { hashPassword, verifyPassword } from './security.js';
import { getEnv } from './config.js';

const env = getEnv();
const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = env.ADMIN_PASSWORD;
const viewerEmail = env.VIEWER_EMAIL?.trim().toLowerCase();
const viewerPassword = env.VIEWER_PASSWORD;

if (!adminEmail || !adminPassword) {
  throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD before running the seed.');
}
if (viewerEmail && !viewerPassword) {
  throw new Error('Set VIEWER_PASSWORD when VIEWER_EMAIL is provided.');
}

async function ensureUser({ email, name, password, role }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (role === 'SUPER_ADMIN' && existing.role !== 'SUPER_ADMIN') {
      if (!await verifyPassword(password, existing.passwordHash)) {
        throw new Error('The configured administrator password does not match the existing account; its role was left unchanged.');
      }
      const promoted = await prisma.user.update({ where: { id: existing.id }, data: { role } });
      console.log(`✓ Promoted verified account to ${role}: ${email}`);
      return promoted;
    }
    console.log(`• ${email} already exists (${existing.role})`);
    return existing;
  }
  const user = await prisma.user.create({
    data: { email, name, passwordHash: await hashPassword(password), role, favoriteGenres: [18, 878] },
  });
  console.log(`✓ Created ${role === 'USER' ? 'demo viewer' : 'administrator'}: ${email}`);
  return user;
}

await ensureUser({ email: adminEmail, name: 'MovieTown Admin', password: adminPassword, role: 'SUPER_ADMIN' });
if (viewerEmail && viewerPassword) await ensureUser({ email: viewerEmail, name: 'Local Viewer', password: viewerPassword, role: 'USER' });

const sources = [
  { name: 'Blender Foundation · Big Buck Bunny', url: 'https://www.youtube.com/embed/aqz-KE-bpKQ', priority: 1, active: true },
  { name: 'Blender Foundation · 4K preview', url: 'https://www.youtube.com/embed/YE7VzlLtp-4', priority: 2, active: true },
  { name: 'MDN · CC0 flower sample', url: '/media/cc0-flower.webm', priority: 3, active: true },
];
await prisma.embedSource.deleteMany({ where: { url: { in: ['https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', '/media/cc0-flower.mp4'] } } });
for (const source of sources) {
  const existing = await prisma.embedSource.findFirst({ where: { OR: [{ url: source.url }, { name: source.name }] } });
  if (existing) await prisma.embedSource.update({ where: { id: existing.id }, data: source });
  else await prisma.embedSource.create({ data: source });
}
console.log('✓ Authorized open-license/sample embed sources are ready.');
console.log(`Administrator configured: ${adminEmail}`);
console.log('Credentials are read from the environment and are not printed.');
await prisma.$disconnect();
