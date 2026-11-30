import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SessionTracker, newStats, nextStepTip, DEFAULT_RULES } from '../src/session.js';

const T0 = Date.UTC(2026, 10, 27, 10, 0, 0);

// Feed a script like [['resting', 30], ['restless', 12]] one second at a time.
function run(script, rules = {}, start = T0) {
  const minutes = [];
  const alerts = [];
  const tr = new SessionTracker(newStats(start), rules, { onMinute: (m) => minutes.push(m), onAlert: (a) => alerts.push(a) });
  let at = start;
  for (const [state, secs] of script) {
    if (state === 'gap') { tr.gap(); at += secs * 1000; continue; }
    for (let i = 0; i < secs; i++) {
      at += 1000;
      tr.add({ at, state, activity: state === 'restless' ? 120 : 2 });
    }
  }
  return { tr, at, minutes, alerts, report: tr.report(at) };
}

test('calm from the start: settles at 0, tip is longer', () => {
  const { report } = run([['resting', 600]]);
  assert.equal(report.settleSeconds, 0);
  assert.equal(report.restlessEpisodes, 0);
  assert.equal(report.longestCalmSeconds, 600);
  assert.equal(report.tip, 'longer');
});

test('restless for 2 min then calm: settle time is 2 min, one episode', () => {
  const { report } = run([['restless', 120], ['resting', 600]]);
  assert.equal(report.settleSeconds, 120);
  assert.equal(report.restlessEpisodes, 1);
  assert.equal(report.restlessSeconds, 120);
  assert.equal(report.durationSeconds, 720);
  assert.equal(report.tip, 'same'); // restless 17% > 10%
});

test('short twitches under N seconds are not episodes, but still count as restless time', () => {
  const { report } = run([['resting', 60], ['restless', 5], ['resting', 60], ['restless', 9], ['resting', 60], ['restless', 10], ['resting', 200]]);
  assert.equal(report.restlessEpisodes, 1);
  assert.equal(report.restlessSeconds, 24);
});

test('settling needs M minutes of calm in one go', () => {
  const { report } = run([['resting', 170], ['restless', 15], ['resting', 179], ['restless', 15], ['resting', 180]]);
  assert.equal(report.settleSeconds, 170 + 15 + 179 + 15);
});

test('never settled → shorter', () => {
  const { report } = run([['resting', 100], ['restless', 20], ['resting', 100], ['restless', 20]]);
  assert.equal(report.settleSeconds, null);
  assert.equal(report.tip, 'shorter');
});

test('alert after K min restless in a row, then a cooldown', () => {
  const { alerts, report } = run([['restless', 299]]);
  assert.equal(alerts.length, 0);
  assert.equal(report.alertCount, 0);
  const r2 = run([['restless', 300]]);
  assert.equal(r2.alerts.length, 1);
  assert.equal(r2.alerts[0].restlessForSeconds, 300);
  assert.equal(r2.report.tip, 'shorter');
  // still restless: next alert only after the 10 min cooldown
  const r3 = run([['restless', 300 + 599]]);
  assert.equal(r3.alerts.length, 1);
  const r4 = run([['restless', 300 + 600]]);
  assert.equal(r4.alerts.length, 2);
});

test('a gap breaks a calm stretch, and offline time is reported', () => {
  const { report } = run([['resting', 120], ['gap', 60], ['resting', 120]]);
  assert.equal(report.longestCalmSeconds, 120);
  assert.equal(report.settleSeconds, null);
  assert.equal(report.offlineSeconds, 60);
});

test('too little data → no tip', () => {
  const { report } = run([['resting', 60], ['gap', 120]]);
  assert.equal(report.tip, 'unknown');
});

test('per-minute summaries', () => {
  const { minutes } = run([['resting', 30], ['restless', 30], ['resting', 60]]);
  // samples land at T0+1 s … T0+120 s, so: 59 s in minute 0, 60 s in minute 1, 1 s in minute 2
  assert.deepEqual(minutes.map((m) => m.dataSeconds), [59, 60, 1]);
  assert.deepEqual(minutes[0], { minuteStart: T0, meanActivity: 60, restlessSeconds: 29, dataSeconds: 59 });
  assert.equal(minutes[1].restlessSeconds, 1);
  assert.equal(minutes[1].minuteStart, T0 + 60000);
});

test('stats survive a JSON round trip (restart resume)', () => {
  const { tr, at } = run([['restless', 120], ['resting', 100]]);
  const restored = new SessionTracker(JSON.parse(JSON.stringify(tr.stats)));
  restored.gap();
  let t = at;
  for (let i = 0; i < 180; i++) restored.add({ at: (t += 1000), state: 'resting', activity: 2 });
  const r = restored.report(t);
  assert.equal(r.restlessEpisodes, 1);
  assert.equal(r.settleSeconds, 220);
});

test('tip rules on their own', () => {
  const base = { durationSeconds: 1000, dataSeconds: 1000, restlessSeconds: 50, settleSeconds: 60, alertCount: 0 };
  assert.equal(nextStepTip(base).tip, 'longer');
  assert.equal(nextStepTip({ ...base, settleSeconds: 400 }).tip, 'same');
  assert.equal(nextStepTip({ ...base, restlessSeconds: 500 }).tip, 'shorter');
  assert.equal(nextStepTip({ ...base, alertCount: 1 }).tip, 'shorter');
  assert.equal(nextStepTip({ ...base, dataSeconds: 400 }).tip, 'unknown');
  assert.ok(DEFAULT_RULES.settleCalmSeconds === 180);
});
