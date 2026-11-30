import type { ActiveWindow, PiMinute, Reading, Segment, Totals } from "./types";

// Groups the states the Pi already classified into stretches of time for drawing.
// No thresholds here: whether a second is resting or restless is decided on the Pi.

/** Longest time between two readings that still counts as data. Same as the Pi's offline limit. */
export const MAX_GAP_MS = 10_000;

/** The time since the previous reading counts as the reading's state. */
export function buildSegments(
  readings: Reading[],
  windows: ActiveWindow[],
  maxGapMs = MAX_GAP_MS,
): Segment[] {
  const segments: Segment[] = [];
  for (const window of windows) {
    let previous = window.start;
    let current: Segment | null = null;
    for (const { t, state } of readings) {
      if (t <= window.start || (window.end !== null && t > window.end)) continue;
      if (t - previous > maxGapMs) {
        current = null;
      } else if (current && current.state === state) {
        current.end = t;
      } else {
        current = { start: previous, end: t, state };
        segments.push(current);
      }
      previous = t;
    }
  }
  return segments;
}

export function summarize(segments: Segment[]): Totals {
  let calmMs = 0;
  let restlessMs = 0;
  let longestCalmMs = 0;
  for (const { start, end, state } of segments) {
    if (state === "resting") {
      calmMs += end - start;
      longestCalmMs = Math.max(longestCalmMs, end - start);
    } else {
      restlessMs += end - start;
    }
  }
  const totalMs = calmMs + restlessMs;
  const calmShare = totalMs === 0 ? null : calmMs / totalMs;
  return { calmMs, restlessMs, totalMs, longestCalmMs, calmShare };
}

/** The stretch the dog is in right now, or null when there is no fresh data. */
export function currentRun(
  segments: Segment[],
  now: number,
  maxGapMs = MAX_GAP_MS,
): Segment | null {
  const last = segments.at(-1);
  return last && now - last.end <= maxGapMs ? last : null;
}

/**
 * The Pi's stored timeline has totals per minute, with no order inside the minute. Each minute is drawn in
 * its true proportions, restless part first, so the drawing agrees with the totals. Its times are not real.
 */
export function minutesToSegments(minutes: PiMinute[], start: number, end: number): Segment[] {
  const segments: Segment[] = [];
  const add = (from: number, to: number, state: Segment["state"]) => {
    if (to <= from) return;
    const last = segments.at(-1);
    if (last && last.state === state && last.end === from) last.end = to;
    else segments.push({ start: from, end: to, state });
  };
  for (const { minuteStart, restlessSeconds, dataSeconds } of minutes) {
    const from = Math.max(start, minuteStart);
    const to = Math.min(end, minuteStart + 60_000, from + dataSeconds * 1000);
    const turn = Math.min(to, from + restlessSeconds * 1000);
    add(from, turn, "restless");
    add(turn, to, "resting");
  }
  return segments;
}
