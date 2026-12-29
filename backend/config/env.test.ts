import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STUN_URL,
  env,
  extractRequestHost,
  getIceServers,
  isAllowedOrigin,
  parseEnvConfig,
  sanitizeErrorMessage,
} from './env';

test('default environment settings match expected development defaults', () => {
  assert.equal(env.MONGODB_DB_NAME, 'syncspace');
  assert.equal(env.JWT_EXPIRES_IN, '7d');
  assert.equal(env.MAX_UPLOAD_MB, 10);
  assert.ok(env.UPLOAD_DIR.endsWith('uploads'));
  assert.ok(env.STUN_SERVER_URLS.includes(DEFAULT_STUN_URL));
});

test('parseEnvConfig safely supplies defaults when all environment variables are missing or invalid', () => {
  const parsed = parseEnvConfig(
    {
      PORT: 'not-a-port',
      NODE_ENV: 'staging',
      MAX_UPLOAD_MB: '-5',
      JWT_EXPIRES_IN: 'invalid',
      STUN_SERVER_URLS: 'http://not-stun.example.com',
      MONGODB_URI: '   ',
      JWT_SECRET: '',
      TURN_SERVER_URL: '',
      TURN_USERNAME: '',
      TURN_CREDENTIAL: '',
    },
    'generated-test-secret'
  );

  assert.equal(parsed.PORT, 3000);
  assert.equal(parsed.NODE_ENV, 'development');
  assert.equal(parsed.IS_PROD, false);
  assert.equal(parsed.MAX_UPLOAD_MB, 10);
  assert.equal(parsed.JWT_EXPIRES_IN, '7d');
  assert.equal(parsed.JWT_SECRET, 'generated-test-secret');
  assert.equal(parsed.USES_CUSTOM_JWT_SECRET, false);
  assert.equal(parsed.MONGODB_URI, '');
  assert.deepEqual(parsed.STUN_SERVER_URLS, [DEFAULT_STUN_URL]);
  assert.equal(parsed.TURN_SERVER_URL, '');
  assert.equal(getIceServers(parsed).length, 1);
});

test('getIceServers includes STUN and omits TURN when TURN_SERVER_URL is unset', () => {
  const servers = getIceServers();
  assert.ok(servers.length >= 1);
  assert.deepEqual(servers[0].urls, env.STUN_SERVER_URLS);
  if (!env.TURN_SERVER_URL) {
    assert.equal(servers.length, 1);
  }
});

test('extractRequestHost prefers first X-Forwarded-Host entry over Host', () => {
  assert.equal(
    extractRequestHost({
      'x-forwarded-host': 'ais-dev.example.run.app, proxy.internal',
      host: 'localhost:3000',
    }),
    'ais-dev.example.run.app'
  );
  assert.equal(extractRequestHost({ host: 'localhost:3000' }), 'localhost:3000');
});

test('isAllowedOrigin supports Preview same-origin host and blocks wildcard in production', () => {
  const opts = {
    isProd: true,
    appUrl: 'https://syncspace.example.com',
    corsOrigin: '*, https://partner.example.com',
  };
  assert.equal(isAllowedOrigin('https://syncspace.example.com', undefined, opts), true);
  assert.equal(isAllowedOrigin('https://partner.example.com', undefined, opts), true);
  assert.equal(
    isAllowedOrigin(
      'https://ais-dev-vpqx6fhq7umllm6an6md4f-533734163594.asia-southeast1.run.app',
      'ais-dev-vpqx6fhq7umllm6an6md4f-533734163594.asia-southeast1.run.app',
      opts
    ),
    true
  );
  assert.equal(isAllowedOrigin('https://evil.example.com', 'syncspace.example.com', opts), false);
  assert.equal(isAllowedOrigin('http://localhost:3000', 'syncspace.example.com', opts), false);
  assert.equal(
    isAllowedOrigin('http://localhost:3000', 'syncspace.example.com', { ...opts, isProd: false }),
    true
  );
});

test('sanitizeErrorMessage redacts MongoDB URIs and secrets', () => {
  const leaked = 'connect failed for mongodb+srv://user:supersecret@cluster0.mongodb.net/syncspace password=abc';
  const clean = sanitizeErrorMessage(leaked);
  assert.equal(clean.includes('supersecret'), false);
  assert.equal(clean.includes('password=abc'), false);
  assert.ok(clean.includes('mongodb://[redacted]'));
});
