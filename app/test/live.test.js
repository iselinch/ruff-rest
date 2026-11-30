import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LiveState } from '../src/live.js';

const msg = (samples) => ({ device: 'collar-1', source: 'esp32', t0: 1, hz: 10, unit: 'mg', samples });
const still = Array.from({ length: 10 }, () => [0, 0, -1000]);

test('device goes offline after the watchdog time and the state becomes unknown', () => {
  let now = 0;
  const live = new LiveState({ thresholdMg: 60, windowSeconds: 2, offlineAfterSeconds: 10, historySeconds: 5, now: () => now });
  assert.equal(live.snapshot().state, 'unknown');
  live.handleMessage(msg(still));
  assert.equal(live.snapshot().online, true);
  assert.equal(live.snapshot().state, 'resting');
  now = 10_000; live.checkWatchdog();
  assert.equal(live.online, true);
  now = 10_001; live.checkWatchdog();
  assert.equal(live.online, false);
  assert.equal(live.snapshot().state, 'unknown');
});

test('history is capped', () => {
  let now = 0;
  const live = new LiveState({ thresholdMg: 60, windowSeconds: 2, offlineAfterSeconds: 10, historySeconds: 5, now: () => (now += 1000) });
  for (let i = 0; i < 8; i++) live.handleMessage(msg(still));
  assert.equal(live.history.length, 5);
});
