import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newBestsFor, personalBests } from '../src/milestones.js';
import { openDb } from '../src/db.js';
import { Sessions } from '../src/sessions.js';
import { DEFAULT_RULES } from '../src/session.js';

const T0 = Date.UTC(2026, 11, 1, 10, 0, 0);
let nextId = 1;
const session = (endedAt, durationSeconds, longestCalmSeconds, settleSeconds) => ({
  id: nextId++, startedAt: endedAt - durationSeconds * 1000, endedAt, durationSeconds, longestCalmSeconds, settleSeconds,
});

test('no sessions means no bests and no updates', () => {
  assert.deepEqual(personalBests([]), {
    bests: { homeAlone: null, longestRest: null, fastestSettle: null },
    updates: [],
  });
});

test('the first session sets every best it can, later ones only beat them', () => {
  const a = session(T0, 600, 300, 200);
  const b = session(T0 + 86_400_000, 900, 200, 400); // longer alone, shorter rest, slower settle
  const c = session(T0 + 2 * 86_400_000, 300, 250, 120); // only a faster settle
  const { bests, updates } = personalBests([c, a, b]); // order in does not matter

  assert.deepEqual(bests.homeAlone, { seconds: 900, sessionId: b.id, at: b.endedAt });
  assert.deepEqual(bests.longestRest, { seconds: 300, sessionId: a.id, at: a.endedAt });
  assert.deepEqual(bests.fastestSettle, { seconds: 120, sessionId: c.id, at: c.endedAt });

  assert.deepEqual(updates.map((u) => [u.sessionId, u.kind, u.seconds, u.previousSeconds]), [
    [c.id, 'fastestSettle', 120, 200],
    [b.id, 'homeAlone', 900, 600],
    [a.id, 'homeAlone', 600, null],
    [a.id, 'longestRest', 300, null],
    [a.id, 'fastestSettle', 200, null],
  ]);
});

test('a tie is not a new best', () => {
  const a = session(T0, 600, 300, 200);
  const b = session(T0 + 1000, 600, 300, 200);
  const { updates } = personalBests([a, b]);
  assert.equal(newBestsFor({ updates }, b.id).length, 0);
});

test('never settled, no calm stretch, short and running sessions do not count', () => {
  const unsettled = session(T0, 600, 0, null);
  const short = session(T0 + 1000, 30, 30, 0);
  const running = { ...session(T0 + 2000, 900, 900, 10), endedAt: null, durationSeconds: null };
  const { bests } = personalBests([unsettled, short, running], { minSessionSeconds: 60 });
  assert.deepEqual(bests.homeAlone, { seconds: 600, sessionId: unsettled.id, at: unsettled.endedAt });
  assert.equal(bests.longestRest, null);
  assert.equal(bests.fastestSettle, null);
});

test('a settle at 0 seconds counts as the fastest', () => {
  const s = session(T0, 600, 600, 0);
  assert.equal(personalBests([s]).bests.fastestSettle.seconds, 0);
});

test('the report of an ended session lists the bests it set', () => {
  let now = T0;
  const s = new Sessions(openDb(':memory:'), DEFAULT_RULES, { now: () => now, milestoneMinSessionSeconds: 60 });
  const run = (calmSeconds) => {
    const { id } = s.start();
    assert.deepEqual(s.report(id).newBests, []); // nothing while it runs
    for (let i = 0; i < calmSeconds; i++) s.add({ at: (now += 1000), state: 'resting', activity: 2 });
    return s.end(id);
  };
  const first = run(240);
  assert.deepEqual(first.newBests.map((u) => u.kind), ['homeAlone', 'longestRest', 'fastestSettle']);
  const second = run(200); // shorter, settles just as fast
  assert.deepEqual(second.newBests, []);
  const third = run(300);
  assert.deepEqual(third.newBests.map((u) => [u.kind, u.previousSeconds]), [['homeAlone', 240], ['longestRest', 240]]);
  assert.equal(s.milestones().bests.homeAlone.sessionId, third.id);
  assert.deepEqual(s.report(first.id).newBests.length, 3); // still shown on the old report
});
