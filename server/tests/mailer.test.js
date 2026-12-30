import test from 'node:test';
import assert from 'node:assert/strict';
import { sendPasswordOtp } from '../mailer.js';

test('password reset emails escape user names and do not log reset codes', async () => {
  const previousEnvironment = {
    NODE_ENV: process.env.NODE_ENV,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
  };
  const previousFetch = globalThis.fetch;
  const previousLog = console.log;
  let emailPayload;
  const logOutput = [];
  process.env.NODE_ENV = 'production';
  process.env.RESEND_API_KEY = 'test-only-key';
  process.env.EMAIL_FROM = 'MovieTown <test@example.com>';
  globalThis.fetch = async (_url, options) => {
    emailPayload = JSON.parse(options.body);
    return new Response('{}', { status: 200 });
  };
  console.log = (...values) => logOutput.push(values.join(' '));

  try {
    await sendPasswordOtp({ email: 'viewer@example.com', name: '<img src=x>', otp: '123456' });
    assert.match(emailPayload.html, /&lt;img src=x&gt;/);
    assert.doesNotMatch(emailPayload.html, /<img src=x>/);

    process.env.NODE_ENV = 'development';
    delete process.env.RESEND_API_KEY;
    const result = await sendPasswordOtp({ email: 'viewer@example.com', name: 'Viewer', otp: '654321' });
    assert.equal(result.devOtp, '654321');
    assert.deepEqual(logOutput, []);
  } finally {
    globalThis.fetch = previousFetch;
    console.log = previousLog;
    for (const [key, value] of Object.entries(previousEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
