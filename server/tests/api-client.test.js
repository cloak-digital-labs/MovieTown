import test from 'node:test';
import assert from 'node:assert/strict';
import { api } from '../../src/lib/api.js';

test('API client refreshes an expired CSRF token and retries the rejected mutation once', async () => {
  const previousFetch = globalThis.fetch;
  const calls = [];
  let tokenNumber = 0;
  globalThis.fetch = async (url, options = {}) => {
    if (url === '/api/auth/csrf') {
      tokenNumber += 1;
      return Response.json({ csrfToken: `csrf-test-${tokenNumber}` });
    }
    calls.push(options.headers.get('x-csrf-token'));
    if (calls.length === 1) {
      return Response.json(
        { error: 'Your security token is missing or invalid. Refresh and try again.' },
        { status: 403 },
      );
    }
    return Response.json({ ok: true });
  };

  try {
    const result = await api('/api/user/watchlist', { method: 'POST', body: { tmdbId: 42 } });
    assert.deepEqual(calls, ['csrf-test-1', 'csrf-test-2']);
    assert.equal(result.ok, true);
  } finally {
    globalThis.fetch = previousFetch;
  }
});
