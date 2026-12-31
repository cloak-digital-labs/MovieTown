#!/usr/bin/env node
// Controlled server-side administrator assignment.
// Usage:
//   npm run admin:promote -- user@example.com --local
//   npm run admin:promote -- user@example.com --remote
// --remote is intentionally explicit; local is the default when neither flag
// is supplied so a local run cannot accidentally modify production D1.
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const email = args.find((arg) => !arg.startsWith('--'));
const remote = args.includes('--remote');

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: node scripts/promote-admin.mjs <email> [--local|--remote]');
  process.exit(1);
}

const escapedEmail = email.trim().toLowerCase().replace(/'/g, "''");
const now = Date.now();
const sql = `UPDATE users SET role = 'admin', updated_at = ${now} WHERE email = '${escapedEmail}'; SELECT id, email, role FROM users WHERE email = '${escapedEmail}';`;
const targetFlag = remote ? '--remote' : '--local';

if (remote) {
  console.warn('WARNING: --remote will modify the production D1 database. Press Ctrl+C within 3 seconds to cancel.');
  await new Promise((resolve) => setTimeout(resolve, 3000));
}

const result = spawnSync(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['wrangler', 'd1', 'execute', 'DB', targetFlag, '--command', sql],
  { stdio: 'inherit' },
);

process.exit(result.status ?? 1);
