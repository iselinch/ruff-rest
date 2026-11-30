import { axisTicks, pieSlice, stairStrokes } from "@/geometry";
import type { Segment } from "@/types";

const MIN = 60_000;
const START = new Date(2026, 10, 30, 12, 6).getTime();
const seg = (from: number, to: number, state: Segment["state"]): Segment => ({
  start: START + from * MIN,
  end: START + to * MIN,
  state,
});
const box = { left: 0, width: 100, top: 10, bottom: 110 };

test("calm is flat, restless climbs, and the strokes join up", () => {
  const segments = [seg(0, 2, "restless"), seg(2, 6, "resting"), seg(6, 10, "restless")];
  const strokes = stairStrokes(segments, START, START + 10 * MIN, box);
  expect(strokes[0]).toMatchObject({ x1: 0, y1: 110, x2: 20 });
  expect(strokes[1].y1).toBe(strokes[1].y2);
  expect(strokes[1].y1).toBeCloseTo(strokes[0].y2);
  expect(strokes[2].x2).toBe(100);
  expect(strokes[2].y2).toBeCloseTo(10);
});

test("a session with no restlessness is one flat line", () => {
  const [stroke] = stairStrokes([seg(0, 10, "resting")], START, START + 10 * MIN, box);
  expect(stroke).toMatchObject({ x1: 0, x2: 100, y1: 110, y2: 110 });
});

test("a hole is not drawn but the height is kept", () => {
  const segments = [seg(0, 2, "restless"), seg(5, 7, "resting"), seg(7, 10, "restless")];
  const strokes = stairStrokes(segments, START, START + 10 * MIN, box);
  expect(strokes[1].x1).toBe(50);
  expect(strokes[1].y1).toBeCloseTo(strokes[0].y2);
});

test("an empty or zero-length session draws nothing and does not break", () => {
  expect(stairStrokes([], START, START, box)).toEqual([]);
  expect(axisTicks(START, START)).toEqual([]);
});

test("ticks are round times inside the session, at most four", () => {
  const ticks = axisTicks(START, START + 130 * MIN);
  expect(ticks.map((t) => t.label)).toEqual(["12:30", "13:00", "13:30", "14:00"]);
});

test("a short demo gets ticks with seconds", () => {
  const ticks = axisTicks(START, START + 50_000);
  expect(ticks.length).toBeGreaterThan(0);
  expect(ticks.length).toBeLessThanOrEqual(4);
  expect(ticks[0].label).toMatch(/^12:06:\d\d$/);
});

test.each([1_000, 20_000, 3 * MIN, 45 * MIN, 9 * 60 * MIN, 40 * 60 * MIN])(
  "never more than four ticks (%d ms)",
  (length) => {
    expect(axisTicks(START, START + length).length).toBeLessThanOrEqual(4);
  },
);

test("pie slices: nothing, all, and a part", () => {
  expect(pieSlice(0, 0, 50)).toBeNull();
  expect(pieSlice(0, 1, 50)).toBe("M -50 0 A 50 50 0 1 1 50 0 A 50 50 0 1 1 -50 0 Z");
  expect(pieSlice(0, 0.25, 50)).toBe("M 0 0 L 0 -50 A 50 50 0 0 1 50 0 Z");
  expect(pieSlice(0.25, 1, 50)).toContain("A 50 50 0 1 1");
});
