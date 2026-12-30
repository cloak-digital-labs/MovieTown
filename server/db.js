import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { AsyncLocalStorage } from 'node:async_hooks';
import { getEnv } from './config.js';

const env = getEnv();
const globalForPrisma = globalThis;
const requestStorage = new AsyncLocalStorage();
const { Pool } = pg;
let localClient;

export function isWorkerRuntime() {
  return Boolean(globalThis.__movietownEnv || globalThis.WebSocketPair);
}

function createLocalClient() {
  if (globalForPrisma.__movietownPrisma) return globalForPrisma.__movietownPrisma;
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) console.warn('MovieTown: DATABASE_URL is not set. Database routes will report a configuration error.');
  localClient = new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
  });
  if (env.NODE_ENV !== 'production') globalForPrisma.__movietownPrisma = localClient;
  return localClient;
}

// Every method is resolved against the current request's client in Workers,
// or the shared local client in Node. This keeps route code runtime-agnostic.
export const prisma = new Proxy({}, {
  get(_target, property) {
    const client = requestStorage.getStore() || createLocalClient();
    const value = client[property];
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

export function createRequestPrisma(workerEnv = getEnv()) {
  const databaseUrl = workerEnv.HYPERDRIVE?.connectionString || workerEnv.DATABASE_URL;
  if (!databaseUrl) throw new Error('Configure a HYPERDRIVE binding or DATABASE_URL for the Workers database adapter.');
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 10000,
  });
  const client = new PrismaClient({
    log: workerEnv.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    adapter: new PrismaPg(pool),
  });
  return { client, pool };
}

export function runWithPrisma(client, callback) {
  return requestStorage.run(client, callback);
}

export async function closeRequestPrisma(client, pool) {
  try { await client.$disconnect(); } catch { /* already closed */ }
  try { await pool.end(); } catch { /* already closed */ }
}

export default prisma;
