// Cloudflare Workers entry point. A request-scoped Prisma client is used for
// TCP database connections; local Node development uses server/index.js instead.
let appPromise;
let dbPromise;

export default {
  async fetch(request, env, ctx) {
    globalThis.__movietownEnv = env;
    if (!appPromise) appPromise = import('./server/app.js');
    if (!dbPromise) dbPromise = import('./server/db.js');
    const [{ default: app }, db] = await Promise.all([appPromise, dbPromise]);
    if (!db.isWorkerRuntime()) return app.fetch(request, env, ctx);
    const { client, pool } = db.createRequestPrisma(env);
    try {
      return await db.runWithPrisma(client, () => app.fetch(request, env, ctx));
    } finally {
      const cleanup = db.closeRequestPrisma(client, pool);
      if (ctx?.waitUntil) ctx.waitUntil(cleanup);
      else await cleanup;
    }
  },
};
