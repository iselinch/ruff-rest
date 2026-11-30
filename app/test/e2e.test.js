// End to end: local MQTT broker -> app -> /api/live and /api/state, using the simulator's message format.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import Aedes from 'aedes';
import mqtt from 'mqtt';
import { start } from '../src/index.js';

const TOPIC = 'ntnu-wot-dog/podengo-7k3q/collar/accel';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('MQTT message in, live state out', async (t) => {
  const aedes = new Aedes();
  const broker = createServer(aedes.handle);
  await new Promise((r) => broker.listen(0, r));
  const url = `mqtt://127.0.0.1:${broker.address().port}`;

  const app = start({ mqttUrl: url, mqttTopic: TOPIC, port: 0, restlessThresholdMg: 60, windowSeconds: 2, offlineAfterSeconds: 10, historySeconds: 300 });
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

  const state = await (await fetch(`${base}/api/state`)).json();
  assert.equal(state.online, true);
  assert.equal(state.device, 'collar-sim');
  assert.equal(state.messages, 6);
  assert.equal(state.rejected, 1);
  assert.equal(state.history.length, 6);

  const page = await fetch(base + '/');
  assert.match(await page.text(), /Puppy live view/);
});
