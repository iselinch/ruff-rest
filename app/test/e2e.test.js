// End to end: local MQTT broker -> app -> /api/live and /api/state, using the simulator's message format.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import * as aedesPkg from 'aedes';
import mqtt from 'mqtt';
import { start } from '../src/index.js';
import { DEFAULT_RULES } from '../src/session.js';

const TOPIC = 'ntnu-wot-dog/podengo-7k3q/collar/accel';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('MQTT message in, live state out', async (t) => {
  // Stands in for Expo's push service
  const pushed = [];
  const pushClient = {
    chunkPushNotifications: (msgs) => [msgs],
    chunkPushNotificationReceiptIds: (ids) => [ids],
    sendPushNotificationsAsync: async (msgs) => { pushed.push(...msgs); return msgs.map(() => ({ status: 'ok', id: 'r' })); },
    getPushNotificationReceiptsAsync: async () => ({}),
  };
  // aedes 1.x: Aedes.createBroker(); aedes 0.x: new Aedes()
  const aedes = aedesPkg.Aedes?.createBroker ? await aedesPkg.Aedes.createBroker() : new aedesPkg.default();
  const broker = createServer(aedes.handle);
  await new Promise((r) => broker.listen(0, r));
  const url = `mqtt://127.0.0.1:${broker.address().port}`;

  const app = start({ mqttUrl: url, mqttTopic: TOPIC, port: 0, restlessThresholdMg: 60, windowSeconds: 2, offlineAfterSeconds: 10, offlineAlertSeconds: 60, historySeconds: 300, dbFile: ':memory:', rules: { ...DEFAULT_RULES, episodeMinSeconds: 2, alertAfterSeconds: 3 }, pushClient });
  const ac = new AbortController();
  let pub;
  t.after(async () => {
    ac.abort();
    pub?.end(true);
    await app.stop();
    await new Promise((r) => aedes.close(r));
    broker.close();
  });
  await new Promise((r) => app.client.once('connect', r));
  await wait(200); // subscription
  const base = `http://127.0.0.1:${app.server.address().port}`;

  pub = mqtt.connect(url);
  await new Promise((r) => pub.once('connect', r));
  const send = (samples) => pub.publish(TOPIC, JSON.stringify({ device: 'collar-sim', source: 'sim', t0: Date.now(), hz: 10, unit: 'mg', samples }));
  const still = Array.from({ length: 10 }, () => [40, -60, -995]);
  const moving = Array.from({ length: 10 }, (_, i) => (i % 2 ? [300, 200, -700] : [-200, -100, -1300]));

  // Open the SSE stream and collect events
  const events = [];
  const res = await fetch(`${base}/api/live`, { signal: ac.signal });
  assert.match(res.headers.get('content-type'), /^text\/event-stream/);
  (async () => {
    const dec = new TextDecoder();
    let buf = '';
    try {
      for await (const chunk of res.body) {
        buf += dec.decode(chunk, { stream: true });
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, i); buf = buf.slice(i + 2);
          const data = block.split('\n').find((l) => l.startsWith('data: '));
          if (data) events.push(JSON.parse(data.slice(6)));
        }
      }
    } catch { /* aborted */ }
  })();

  send(still); await wait(100); send(still); await wait(100);
  send(moving); await wait(100); send(moving); await wait(100);
  pub.publish(TOPIC, 'garbage'); await wait(100);
  send(still); await wait(100); send(still); await wait(200);

  const states = events.map((e) => e.state);
  assert.equal(states[0], 'unknown'); // initial snapshot
  assert.deepEqual(states.slice(1), ['resting', 'resting', 'restless', 'restless', 'restless', 'resting']);
  assert.equal(events[0].session, null);

  const state = await (await fetch(`${base}/api/state`)).json();
  assert.equal(state.online, true);
  assert.equal(state.device, 'collar-sim');
  assert.equal(state.messages, 6);
  assert.equal(state.rejected, 1);
  assert.equal(state.history.length, 6);

  const page = await fetch(base + '/');
  assert.match(await page.text(), /<title>Puppy/);

  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);
  assert.equal(typeof health.time, 'number');

  const call = (method, path, body) => fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
  const post = (path, body) => call('POST', path, body);

  // Register the phone for push
  const token = 'ExponentPushToken[e2eeeeeeeeeeeeeeeeeeee]';
  const bad = await post('/api/push/subscribe', { token: 'nope' });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).code, 'INVALID_PUSH_TOKEN');
  assert.equal((await post('/api/push/subscribe', { token, platform: 'windows' })).status, 400);
  const sub = await post('/api/push/subscribe', { token, platform: 'android' });
  assert.equal(sub.status, 201);
  assert.equal((await sub.json()).token, token);
  assert.equal((await post('/api/push/subscribe', { token, platform: 'android' })).status, 200);
  assert.deepEqual(app.db.pushTokens(), [token]);

  // The dog's profile
  assert.equal((await fetch(`${base}/api/profile`)).status, 404);
  const noName = await call('PUT', '/api/profile', { name: '' });
  assert.deepEqual(await noName.json(), { error: 'name is required', code: 'INVALID_PROFILE', field: 'name' });
  const saved = await call('PUT', '/api/profile', { name: 'Marta', breed: 'Podengo', birthday: '2026-02-13' });
  assert.equal(saved.status, 200);
  const profile = await (await fetch(`${base}/api/profile`)).json();
  assert.equal(profile.breed, 'Podengo');
  assert.equal(profile.birthday, '2026-02-13');
  assert.equal(profile.photoUpdatedAt, null);
  assert.equal((await fetch(`${base}/api/profile/photo`)).status, 404);
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  assert.equal((await call('PUT', '/api/profile/photo', { type: 'image/gif', data: 'R0lG' })).status, 400);
  const big = await call('PUT', '/api/profile/photo', { type: 'image/jpeg', data: 'A'.repeat(13_000_000) });
  assert.deepEqual([big.status, (await big.json()).code], [413, 'INVALID_PHOTO']);
  assert.equal((await call('PUT', '/api/profile/photo', { type: 'image/jpeg', data: jpeg.toString('base64') })).status, 204);
  const photo = await fetch(`${base}/api/profile/photo`);
  assert.equal(photo.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), jpeg);
  assert.equal(typeof (await (await fetch(`${base}/api/profile`)).json()).photoUpdatedAt, 'number');

  // Error shape
  const unknown = await fetch(`${base}/api/nope`);
  assert.deepEqual([unknown.status, (await unknown.json()).code], [404, 'NOT_FOUND']);
  const broken = await fetch(`${base}/api/sessions/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  assert.deepEqual([broken.status, (await broken.json()).code], [400, 'INVALID_JSON']);

  // A session over the API: leave, the dog moves, come home
  const badMinutes = await post('/api/sessions/start', { plannedMinutes: 'ten' });
  assert.deepEqual([badMinutes.status, (await badMinutes.json()).code], [400, 'INVALID_PLANNED_MINUTES']);
  const startRes = await post('/api/sessions/start', { plannedMinutes: 10 });
  assert.equal(startRes.status, 201);
  const session = await startRes.json();
  const again = await post('/api/sessions/start');
  assert.equal(again.status, 409);
  assert.deepEqual(await again.json(), { error: 'A session is already running', code: 'SESSION_ALREADY_RUNNING', sessionId: session.id });
  send(moving); await wait(100); send(moving); await wait(100); send(moving); await wait(100); send(still); await wait(200);
  // Restless for 3 s (K in this test) sends one push to the registered phone
  assert.equal(pushed.length, 1);
  assert.equal(pushed[0].to, token);
  assert.equal(pushed[0].title, 'Restless for 3 seconds');
  assert.deepEqual(pushed[0].data, { type: 'restless_alert', sessionId: session.id });
  const during = await (await fetch(`${base}/api/state`)).json();
  assert.equal(during.session.id, session.id);
  assert.equal(during.session.restlessEpisodes, 1);
  const endRes = await post(`/api/sessions/${session.id}/end`);
  assert.equal(endRes.status, 200);
  const report = await endRes.json();
  assert.equal(report.restlessEpisodes, 1);
  assert.equal(report.restlessSeconds, 4); // the window still holds movement for one second after it stops
  assert.ok(['longer', 'same', 'shorter', 'unknown'].includes(report.tip));
  assert.equal(report.timeline.length >= 1, true);
  const ended = await post(`/api/sessions/${session.id}/end`);
  assert.deepEqual([ended.status, (await ended.json()).code], [409, 'SESSION_ALREADY_ENDED']);
  const missing = await fetch(`${base}/api/sessions/999`);
  assert.deepEqual([missing.status, (await missing.json()).code], [404, 'SESSION_NOT_FOUND']);
  assert.equal((await post('/api/sessions/999/end')).status, 404);

  // Notifications turned off
  assert.equal((await call('DELETE', '/api/push/subscribe', { token })).status, 204);
  assert.equal((await call('DELETE', '/api/push/subscribe', { token })).status, 204);
  assert.deepEqual(app.db.pushTokens(), []);
  const list = await (await fetch(`${base}/api/sessions`)).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].tip, report.tip);
  const older = await (await fetch(`${base}/api/sessions?limit=1&before=${list[0].startedAt}`)).json();
  assert.deepEqual(older, []);
  const badLimit = await fetch(`${base}/api/sessions?limit=0`);
  assert.deepEqual([badLimit.status, (await badLimit.json()).code], [400, 'INVALID_LIMIT']);
  const badBefore = await fetch(`${base}/api/sessions?before=yesterday`);
  assert.deepEqual([badBefore.status, (await badBefore.json()).code], [400, 'INVALID_BEFORE']);
});
