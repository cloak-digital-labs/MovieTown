import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

class D1Statement {
  constructor(db, sql, params = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }

  bind(...params) {
    return new D1Statement(this.db, this.sql, params.map((value) => (value === undefined ? null : value)));
  }

  async first(column) {
    const statement = this.db.prepare(this.sql);
    const row = statement.get(...this.params);
    if (!row) return null;
    return column ? row[column] ?? null : { ...row };
  }

  async all() {
    const statement = this.db.prepare(this.sql);
    const rows = statement.all(...this.params).map((row) => ({ ...row }));
    return { results: rows, success: true, meta: { changes: 0 } };
  }

  async run() {
    const statement = this.db.prepare(this.sql);
    const info = statement.run(...this.params);
    return {
      results: [],
      success: true,
      meta: { changes: Number(info.changes || 0), last_row_id: Number(info.lastInsertRowid || 0) },
    };
  }

  async raw() {
    return this.db.prepare(this.sql).all(...this.params);
  }
}

class D1Database {
  constructor(file = ':memory:') {
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA foreign_keys = ON;');
  }

  prepare(sql) {
    return new D1Statement(this.db, sql);
  }

  async batch(statements) {
    const results = [];
    this.db.exec('BEGIN');
    try {
      for (const statement of statements) {
        const isRead = /^\s*(SELECT|WITH|PRAGMA)/i.test(statement.sql) || /RETURNING\s+[\s\S]*$/i.test(statement.sql);
        const result = isRead ? await statement.all() : await statement.run();
        results.push(result);
      }
      this.db.exec('COMMIT');
      return results;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  exec(sql) {
    this.db.exec(sql);
  }

  close() {
    this.db.close();
  }
}

export function applyMigrations(db) {
  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    db.exec(sql);
  }
}

export function createTestDb(file = ':memory:') {
  const db = new D1Database(file);
  applyMigrations(db);
  return db;
}

export function createTestEnv(overrides = {}) {
  const DB = createTestDb();
  return {
    DB,
    ENVIRONMENT: 'test',
    APP_URL: 'http://localhost:5173',
    ALLOWED_ORIGINS: 'http://localhost:5173',
    TMDB_API_KEY: 'test-api-key',
    TMDB_LANGUAGE: 'en-US',
    TMDB_REGION: 'IN',
    SESSION_TTL_SECONDS: '3600',
    RATE_LIMIT_MAX_LOGIN: '50',
    RATE_LIMIT_MAX_REGISTER: '50',
    ...overrides,
  };
}

/**
 * Tiny cookie-aware client around Hono's app.request for integration tests.
 */
export class TestClient {
  constructor(app, env) {
    this.app = app;
    this.env = env;
    this.cookies = new Map();
    this.csrfToken = null;
  }

  cookieHeader() {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  storeCookies(response) {
    const cookies = typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [response.headers.get('set-cookie')].filter(Boolean);
    for (const raw of cookies) {
      const [pair, ...attributes] = raw.split(';');
      const index = pair.indexOf('=');
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      const expired = attributes.some((attribute) => /max-age=0/i.test(attribute.trim()));
      if (!name) continue;
      if (expired || value === '') this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async fetchCsrf() {
    const response = await this.app.request('http://localhost/api/auth/csrf', {
      method: 'GET',
      headers: { Origin: 'http://localhost:5173' },
    }, this.env);
    this.storeCookies(response);
    const body = await response.json();
    this.csrfToken = body.csrfToken;
    return body;
  }

  async request(path, { method = 'GET', body, headers = {}, skipCsrf = false, origin = 'http://localhost:5173' } = {}) {
    const upper = method.toUpperCase();
    const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(upper);
    if (mutating && !skipCsrf && !this.csrfToken) await this.fetchCsrf();

    const requestHeaders = { ...headers };
    if (origin) requestHeaders.Origin = origin;
    if (this.cookies.size) requestHeaders.Cookie = this.cookieHeader();
    if (mutating && !skipCsrf && !requestHeaders['X-CSRF-Token']) requestHeaders['X-CSRF-Token'] = this.csrfToken;
    if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';

    const response = await this.app.request(`http://localhost${path}`, {
      method: upper,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    }, this.env);
    this.storeCookies(response);
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: response.status, body: data, headers: response.headers, response };
  }
}
