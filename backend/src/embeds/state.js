import { PROVIDER_BY_ID } from './provider-config.js';

// Admin toggles are stored in an optional Workers KV namespace (PROVIDER_STATE)
// so the four-table D1 schema stays minimal. Without a KV binding (for example
// in unit tests or a single local dev isolate) overrides are kept per env object.
const STORE_KEY = 'provider-overrides:v1';
const memoryOverrides = new WeakMap();

function sanitizeOverrides(value) {
  const clean = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return clean;
  for (const [providerId, enabled] of Object.entries(value)) {
    if (PROVIDER_BY_ID.has(providerId) && typeof enabled === 'boolean') clean[providerId] = enabled;
  }
  return clean;
}

function parseStored(raw) {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return sanitizeOverrides(JSON.parse(raw));
    } catch {
      return {};
    }
  }
  return sanitizeOverrides(raw);
}

export async function readProviderOverrides(env) {
  const store = env?.PROVIDER_STATE;
  if (store && typeof store.get === 'function') {
    try {
      return parseStored(await store.get(STORE_KEY));
    } catch {
      // Fail closed to the static/env defaults if the state store is unavailable.
      return {};
    }
  }
  return sanitizeOverrides(env && typeof env === 'object' ? memoryOverrides.get(env) : null);
}

export async function writeProviderOverride(env, providerId, enabled) {
  if (!PROVIDER_BY_ID.has(providerId)) throw new Error(`Unknown provider: ${providerId}`);
  const current = await readProviderOverrides(env);
  const next = sanitizeOverrides({ ...current, [providerId]: Boolean(enabled) });
  const store = env?.PROVIDER_STATE;
  if (store && typeof store.put === 'function') {
    await store.put(STORE_KEY, JSON.stringify(next));
  } else if (env && typeof env === 'object') {
    memoryOverrides.set(env, next);
  }
  return next;
}
