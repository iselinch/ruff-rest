import { clock, duration, partOf, percent, shortDuration } from "@/format";

test.each([
  [0, "0 seconds", "0 s"],
  [1_000, "1 second", "1 s"],
  [59_900, "59 seconds", "59 s"],
  [60_000, "1 minute", "1 min"],
  [15 * 60_000 + 59_000, "15 minutes", "15 min"],
])("%d ms", (ms, long, short) => {
  expect(duration(ms)).toBe(long);
  expect(shortDuration(ms)).toBe(short);
});

test("clock is 24 hour with leading zeros", () => {
  expect(clock(new Date(2026, 10, 30, 6, 5).getTime())).toBe("06:05");
});

test("calm and restless percentages always add up to 100", () => {
  for (const share of [0, 0.125, 0.5, 0.602, 0.999, 1]) {
    const p = percent(share);
    expect(p.calm + p.restless).toBe(100);
  }
});

test.each([
  [35_000, 61_000, "35 of 61 seconds"],
  [95_000, 180_000, "95 of 180 seconds"],
  [0, 1_000, "0 of 1 second"],
  [82 * 60_000, 130 * 60_000, "82 of 130 minutes"],
])("%d of %d ms", (part, whole, expected) => {
  expect(partOf(part, whole)).toBe(expected);
});
