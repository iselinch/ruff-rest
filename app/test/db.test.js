import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { Sessions } from '../src/sessions.js';
import { DEFAULT_RULES } from '../src/session.js';

const T0 = Date.UTC(2026, 10, 27, 10, 0, 0);

test('start, feed, end, report and history', () => {
  let now = T0;
  const db = openDb(':memory:');
  const s = new Sessions(db, DEFAULT_RULES, { now: () => now });
  const started = s.start(20);
  assert.equal(started.plannedMinutes, 20);
  assert.throws(() => s.start(), { status: 409 });
  for (let i = 0; i < 130; i++) s.add({ at: (now += 1000), state: i < 30 ? 'restless' : 'resting', activity: i < 30 ? 100 : 2 });
  assert.equal(s.live().restlessEpisodes, 1);
  const report = s.end(started.id);
  assert.equal(report.durationSeconds, 130);
  assert.equal(report.restlessSeconds, 30);
  assert.equal(report.settleSeconds, null); // only 100 s calm, M is 120
  assert.equal(report.tip, 'shorter');
  assert.equal(report.timeline.length, 3);
  assert.equal(report.timeline.reduce((a, m) => a + m.dataSeconds, 0), 130);
  assert.equal(s.live(), null);
  assert.throws(() => s.end(started.id), { status: 409 });
  assert.throws(() => s.end(999), { status: 404 });
  assert.equal(s.list().length, 1);
  assert.equal(s.lastEnded().id, started.id);
});

test('a running session is resumed after a restart', () => {
  let now = T0;
  const db = openDb(':memory:');
  const a = new Sessions(db, DEFAULT_RULES, { now: () => now, saveEverySeconds: 10 });
  const { id } = a.start();
  for (let i = 0; i < 60; i++) a.add({ at: (now += 1000), state: 'restless', activity: 100 });
  a.flush();
  // "restart": new Sessions object over the same database
  now += 30_000;
  const b = new Sessions(db, DEFAULT_RULES, { now: () => now });
  assert.equal(b.active.id, id);
  for (let i = 0; i < 200; i++) b.add({ at: (now += 1000), state: 'resting', activity: 2 });
  const r = b.end(id);
  assert.equal(r.restlessSeconds, 60);
  assert.equal(r.restlessEpisodes, 1);
  assert.equal(r.offlineSeconds, 30);
  assert.equal(r.settleSeconds, 90);
});

test('sessions come 10 at a time, newest first, with before for the next page', () => {
  const db = openDb(':memory:');
  for (let i = 0; i < 25; i++) db.createSession(T0 + i * 60_000, null, {});
  const first = db.listSessions({ limit: 10 });
  assert.equal(first.length, 10);
  assert.equal(first[0].startedAt, T0 + 24 * 60_000);
  const second = db.listSessions({ limit: 10, before: first.at(-1).startedAt });
  assert.equal(second[0].startedAt, T0 + 14 * 60_000);
  const third = db.listSessions({ limit: 10, before: second.at(-1).startedAt });
  assert.equal(third.length, 5);
  assert.equal(db.listSessions().length, 25);
});
