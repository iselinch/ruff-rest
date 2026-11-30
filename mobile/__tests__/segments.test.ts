import { buildSegments, currentRun, minutesToSegments, summarize } from "@/segments";
import type { Reading } from "@/types";

const S = 1000;
/** One reading per second, from second `from` up to and including second `to`. */
const run = (state: Reading["state"], from: number, to: number): Reading[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ t: (from + i) * S, state }));

test("one state for 30 s is one segment", () => {
  expect(buildSegments(run("resting", 1, 30), [{ start: 0, end: null }])).toEqual([
    { start: 0, end: 30 * S, state: "resting" },
  ]);
});

test("alternating states give contiguous segments", () => {
  const readings = [...run("resting", 1, 10), ...run("restless", 11, 15)];
  expect(buildSegments(readings, [{ start: 0, end: null }])).toEqual([
    { start: 0, end: 10 * S, state: "resting" },
    { start: 10 * S, end: 15 * S, state: "restless" },
  ]);
});

test("a gap over 10 s counts as neither state", () => {
  const readings = [...run("resting", 1, 5), ...run("resting", 20, 25)];
  expect(buildSegments(readings, [{ start: 0, end: null }])).toEqual([
    { start: 0, end: 5 * S, state: "resting" },
    { start: 20 * S, end: 25 * S, state: "resting" },
  ]);
});

test("a gap of exactly 10 s is still data", () => {
  const readings: Reading[] = [
    { t: 1 * S, state: "resting" },
    { t: 11 * S, state: "resting" },
  ];
  expect(buildSegments(readings, [{ start: 0, end: null }])).toEqual([
    { start: 0, end: 11 * S, state: "resting" },
  ]);
});

test("paused time is a hole, even when pausing twice", () => {
  const windows = [
    { start: 0, end: 10 * S },
    { start: 20 * S, end: 25 * S },
    { start: 40 * S, end: null },
  ];
  expect(buildSegments(run("resting", 1, 45), windows)).toEqual([
    { start: 0, end: 10 * S, state: "resting" },
    { start: 20 * S, end: 25 * S, state: "resting" },
    { start: 40 * S, end: 45 * S, state: "resting" },
  ]);
});

test("a short pause does not join its sides", () => {
  const windows = [
    { start: 0, end: 10 * S },
    { start: 11 * S, end: null },
  ];
  expect(buildSegments(run("resting", 1, 15), windows)).toHaveLength(2);
});

test("readings before the session are ignored", () => {
  expect(buildSegments(run("restless", 1, 20), [{ start: 20 * S, end: null }])).toEqual([]);
});

test("totals are summed from the segments", () => {
  const segments = buildSegments(
    [...run("restless", 1, 20), ...run("resting", 21, 80), ...run("restless", 81, 100)],
    [{ start: 0, end: null }],
  );
  expect(summarize(segments)).toEqual({
    calmMs: 60 * S,
    restlessMs: 40 * S,
    totalMs: 100 * S,
    longestCalmMs: 60 * S,
    calmShare: 0.6,
  });
});

test("no data gives no share instead of dividing by zero", () => {
  expect(summarize([])).toEqual({
    calmMs: 0,
    restlessMs: 0,
    totalMs: 0,
    longestCalmMs: 0,
    calmShare: null,
  });
});

test("the current run ends when data stops", () => {
  const segments = buildSegments(run("resting", 1, 30), [{ start: 0, end: null }]);
  expect(currentRun(segments, 31 * S)).toEqual(segments[0]);
  expect(currentRun(segments, 41 * S)).toBeNull();
  expect(currentRun([], 0)).toBeNull();
});

test("Pi minutes are drawn in their true proportions, so the drawing agrees with the totals", () => {
  const M = 60 * S;
  const minutes = [
    { minuteStart: 0, restlessSeconds: 0, dataSeconds: 60 },
    { minuteStart: M, restlessSeconds: 0, dataSeconds: 60 },
    { minuteStart: 2 * M, restlessSeconds: 15, dataSeconds: 60 },
    { minuteStart: 5 * M, restlessSeconds: 30, dataSeconds: 30 },
  ];
  const segments = minutesToSegments(minutes, 0, 6 * M);
  expect(segments).toEqual([
    { start: 0, end: 2 * M, state: "resting" },
    { start: 2 * M, end: 2 * M + 15 * S, state: "restless" },
    { start: 2 * M + 15 * S, end: 3 * M, state: "resting" },
    { start: 5 * M, end: 5.5 * M, state: "restless" },
  ]);
  expect(summarize(segments)).toMatchObject({ calmMs: 165 * S, restlessMs: 45 * S });
});

test("a Pi minute is cut to the session when it started mid-minute", () => {
  const minute = { minuteStart: 0, restlessSeconds: 10, dataSeconds: 40 };
  expect(minutesToSegments([minute], 20 * S, 60 * S)).toEqual([
    { start: 20 * S, end: 30 * S, state: "restless" },
    { start: 30 * S, end: 60 * S, state: "resting" },
  ]);
});
