import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Classifier, magnitude, stdDev } from '../src/classifier.js';
import { parseMessage } from '../src/message.js';

const msg = (samples, extra = {}) => ({ device: 'd', source: 'sim', t0: 1795443706183, hz: 10, unit: 'mg', samples, ...extra });
const still = (n = 10) => Array.from({ length: n }, (_, i) => [30, 71, -996 + (i % 2)]);
const moving = (n = 10) => Array.from({ length: n }, (_, i) => (i % 2 ? [300, 200, -700] : [-200, -100, -1300]));

test('magnitude and stdDev', () => {
  assert.equal(magnitude([0, 0, -1000]), 1000);
  assert.equal(magnitude([3, 4, 0]), 5);
  assert.equal(stdDev([]), 0);
  assert.equal(stdDev([5, 5, 5]), 0);
  assert.equal(stdDev([2, 4, 4, 4, 5, 5, 7, 9]), 2);
});

test('still harness is resting with low activity (~1–2 mg like the real board)', () => {
  const c = new Classifier();
  c.push(msg(still()));
  const r = c.push(msg(still()));
  assert.equal(r.state, 'resting');
  assert.ok(r.activity < 2, `activity ${r.activity}`);
  assert.equal(r.warmingUp, false);
});

test('moving harness is restless', () => {
  const c = new Classifier();
  c.push(msg(moving()));
  const r = c.push(msg(moving()));
  assert.equal(r.state, 'restless');
  assert.ok(r.activity > 60);
});

test('window is 2 s, so the state flips back to resting within 2 messages of stopping', () => {
  const c = new Classifier();
  c.push(msg(moving()));
  c.push(msg(moving()));
  assert.equal(c.push(msg(still())).state, 'restless'); // half the window still moving
  assert.equal(c.push(msg(still())).state, 'resting');
  assert.equal(c.window.length, 20);
});

test('threshold is configurable and strict (> not >=)', () => {
  const c = new Classifier({ thresholdMg: 1000 });
  c.push(msg(moving()));
  assert.equal(c.push(msg(moving())).state, 'resting');
});

test('window follows hz', () => {
  const c = new Classifier({ windowSeconds: 2 });
  c.push(msg(still(25), { hz: 25 }));
  c.push(msg(still(25), { hz: 25 }));
  c.push(msg(still(25), { hz: 25 }));
  assert.equal(c.window.length, 50);
});

test('result time is the last sample', () => {
  const r = new Classifier().push(msg(still()));
  assert.equal(r.t, 1795443706183 + 900);
});

test('parseMessage accepts the device contract and rejects bad payloads', () => {
  const good = JSON.stringify(msg(still(2)));
  assert.equal(parseMessage(Buffer.from(good)).ok, true);
  const bad = [
    'not json',
    '[]',
    JSON.stringify({ ...msg(still(2)), unit: 'g' }),
    JSON.stringify({ ...msg(still(2)), samples: [] }),
    JSON.stringify({ ...msg(still(2)), samples: [[1, 2]] }),
    JSON.stringify({ ...msg(still(2)), samples: [[1, 2, 'x']] }),
    JSON.stringify({ ...msg(still(2)), hz: 0 }),
    JSON.stringify({ ...msg(still(2)), t0: 'now' }),
    JSON.stringify({ ...msg(still(2)), device: undefined }),
  ];
  for (const b of bad) assert.equal(parseMessage(Buffer.from(b)).ok, false, b);
});
