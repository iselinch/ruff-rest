// The access key check in front of the API (docs/api.md, "Access key").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createServer, keyMatches } from '../src/server.js';

const KEY = 'test-key-123';

function fakeDeps() {
  const live = Object.assign(new EventEmitter(), { snapshot: () => ({ online: false, state: 'unknown' }), history: [] });
  const sessions = Object.assign(new EventEmitter(), { live: () => null, lastEnded: () => null, list: () => [] });
  return { live, sessions, rules: {}, db: {}, now: () => 1 };
}

async function serve(t, apiKey) {
  const server = createServer({ ...fakeDeps(), apiKey }).listen(0);
  await new Promise((r) => server.once('listening', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  return `http://127.0.0.1:${server.address().port}`;
}

test('with a key set: no key or a wrong key gives 401 INVALID_API_KEY', async (t) => {
  const base = await serve(t, KEY);
  for (const headers of [{}, { 'X-Api-Key': 'wrong' }, { Authorization: 'Bearer wrong' }]) {
    const res = await fetch(`${base}/api/sessions`, { headers });
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Missing or wrong access key', code: 'INVALID_API_KEY' });
  }
  // Unknown paths are also hidden behind the key
  assert.equal((await fetch(`${base}/api/nope`)).status, 401);
});

test('with a key set: header, bearer token and ?key= all work', async (t) => {
  const base = await serve(t, KEY);
  assert.equal((await fetch(`${base}/api/sessions`, { headers: { 'X-Api-Key': KEY } })).status, 200);
  assert.equal((await fetch(`${base}/api/sessions`, { headers: { Authorization: `Bearer ${KEY}` } })).status, 200);
  assert.equal((await fetch(`${base}/api/sessions?key=${KEY}`)).status, 200);
  assert.equal((await fetch(`${base}/api/nope`, { headers: { 'X-Api-Key': KEY } })).status, 404);
});

test('with a key set: /api/health and the web page stay open', async (t) => {
  const base = await serve(t, KEY);
  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true, time: 1 });
  assert.equal((await fetch(`${base}/`)).status, 200);
});

test('without a key set the API is open (local testing)', async (t) => {
  const base = await serve(t, '');
  assert.equal((await fetch(`${base}/api/sessions`)).status, 200);
});

test('keyMatches', () => {
  assert.equal(keyMatches(KEY, KEY), true);
  assert.equal(keyMatches('test-key-12', KEY), false);
  assert.equal(keyMatches(null, KEY), false);
  assert.equal(keyMatches('', KEY), false);
});
