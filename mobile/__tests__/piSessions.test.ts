import { newest, pastFromPi, rangeFromPi, sessionFromPi } from "@/piSessions";
import { sampleLastSession, sampleRange, sampleToday } from "@/sampleData";
import { summarize } from "@/segments";
import type { LongRange, PiSession } from "@/types";

const START = new Date(2026, 10, 30, 12, 0).getTime();

const pi = (change: Partial<PiSession> = {}): PiSession => ({
  id: 1,
  startedAt: START,
  endedAt: START + 600_000,
  durationSeconds: 600,
  settleSeconds: 120,
  restlessSeconds: 150,
  longestCalmSeconds: 300,
  offlineSeconds: 100,
  tip: "same",
  tipReason: "The puppy settled, with some restless spells.",
  ...change,
});

test("totals come from the Pi's numbers, not from the drawn segments", () => {
  const session = sessionFromPi(
    pi({ timeline: [{ minuteStart: START, restlessSeconds: 0, dataSeconds: 60 }] }),
  );
  expect(session.totals).toEqual({
    calmMs: 350_000,
    restlessMs: 150_000,
    totalMs: 500_000,
    longestCalmMs: 300_000,
    calmShare: 0.7,
  });
  expect(session.segments).toHaveLength(1);
  expect(session.settledAt).toBe(START + 120_000);
  expect(session.source).toBe("live");
  expect(session.exactTimes).toBe(false);
});

test("the Pi's tip is shown with its reason", () => {
  expect(sessionFromPi(pi()).tip).toEqual({
    title: "Repeat the same length",
    text: ["The puppy settled, with some restless spells."],
    source: "live",
  });
});

test("a session that never settled and had no data", () => {
  const session = sessionFromPi(
    pi({ settleSeconds: null, restlessSeconds: 0, longestCalmSeconds: 0, offlineSeconds: 600 }),
  );
  expect(session.settledAt).toBeNull();
  expect(session.totals.calmShare).toBeNull();
});

test("a range adds sessions up per day and leaves out older and running ones", () => {
  const now = START + 3_600_000;
  const day = 24 * 3_600_000;
  const history = rangeFromPi(
    [
      pi({ id: 4, endedAt: null, durationSeconds: null }),
      pi({ id: 3 }),
      pi({ id: 2, startedAt: START - 2 * day, endedAt: START - 2 * day + 600_000 }),
      pi({ id: 1, startedAt: START - 10 * day, endedAt: START - 10 * day + 600_000 }),
    ],
    "1w",
    now,
  );
  expect(history?.days).toHaveLength(2);
  expect(history?.totals.totalMs).toBe(1_000_000);
  expect(history?.source).toBe("live");
});

test("a range without sessions is null, so the sample is shown instead", () => {
  expect(rangeFromPi([], "4w", START)).toBeNull();
});

test("sample sessions add up", () => {
  for (const session of [sampleLastSession(START), sampleToday(START)]) {
    expect(session.totals).toEqual(summarize(session.segments));
    expect(session.totals.totalMs).toBe(session.end - session.start);
    expect(session.source).toBe("sample");
  }
});

test.each<LongRange>(["1w", "4w", "3m"])("sample range %s adds up", (range) => {
  const history = sampleRange(range, START);
  const sum = history.days.reduce((total, d) => total + d.totals.totalMs, 0);
  expect(history.totals.totalMs).toBe(sum);
  expect(history.totals.calmMs + history.totals.restlessMs).toBe(history.totals.totalMs);
  expect(history.days.length).toBeGreaterThan(1);
});

test("the irregular sample is the one that shows the sad dog", () => {
  expect(sampleToday(START).pattern).toBe("irregular");
  expect(sampleLastSession(START).pattern).toBe("usual");
});

test("the session that just ended is used until the Pi has a later one", () => {
  const ended = { ...sessionFromPi(pi()), exactTimes: true };
  const same = sessionFromPi(pi());
  const startedAt = START + 3_600_000;
  const later = sessionFromPi(pi({ id: 2, startedAt, endedAt: startedAt + 100_000 }));
  expect(newest(ended, same)).toBe(ended);
  expect(newest(ended, later)).toBe(later);
  expect(newest(ended, sampleToday(START + 7_200_000))).toBe(ended);
  expect(newest(null, same)).toBe(same);
  expect(newest(ended, null)).toBe(ended);
});

test("past sessions leave out the running one and come newest first, with the Pi's tip", () => {
  const older = pi({ id: 1 });
  const newer = pi({
    id: 2,
    startedAt: START + 3_600_000,
    endedAt: START + 4_200_000,
    tip: "longer",
  });
  const running = pi({ id: 3, startedAt: START + 7_200_000, endedAt: null });
  const past = pastFromPi([older, running, newer]);
  expect(past.map((s) => s.id)).toEqual([2, 1]);
  expect(past[0]).toMatchObject({ start: newer.startedAt, end: newer.endedAt });
  expect(past[0].tip?.title).toBe("Try a little longer next time");
  expect(past[1].totals.calmMs).toBe(350_000);
});
