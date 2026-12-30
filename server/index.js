import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import app from './app.js';

const server = new Hono();
server.route('/', app);
server.use('*', serveStatic({ root: './dist' }));
server.get('*', async (c) => {
  const indexPath = resolve('dist/index.html');
  if (!existsSync(indexPath)) return c.text('MovieTown frontend has not been built. Run npm run build or use npm run dev.', 503);
  return c.html(await readFile(indexPath, 'utf8'));
});

const port = Number(globalThis.process?.env?.PORT || 3000);
serve({ fetch: server.fetch, port, hostname: '0.0.0.0' }, (info) => {
  console.log(`MovieTown listening on http://0.0.0.0:${info.port}`);
});
