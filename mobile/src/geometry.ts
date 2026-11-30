import { clock, clockSeconds } from "./format";
import { startOfDay } from "./piSessions";
import type { DogState, Segment } from "./types";

// Where the graph and pie parts go. Pure, so the shapes can be tested.

export interface Box {
  left: number;
  width: number;
  top: number;
  bottom: number;
}

export interface Stroke {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  state: DogState;
  ms: number;
}

/** Calm is flat and restless climbs: the height is the restless time so far. */
export function stairStrokes(segments: Segment[], start: number, end: number, box: Box): Stroke[] {
  if (end <= start) return [];
  const x = (t: number) => box.left + ((t - start) / (end - start)) * box.width;
  const restless = segments.filter((s) => s.state === "restless");
  const totalRestless = restless.reduce((sum, s) => sum + s.end - s.start, 0);
  let y = box.bottom;
  return segments.map(({ start: from, end: to, state }) => {
    const climb = state === "restless" ? ((to - from) / totalRestless) * (box.bottom - box.top) : 0;
    const stroke = { x1: x(from), y1: y, x2: x(to), y2: y - climb, state, ms: to - from };
    y = stroke.y2;
    return stroke;
  });
}

export interface Tick {
  t: number;
  label: string;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const STEPS = [
  5 * SECOND,
  15 * SECOND,
  30 * SECOND,
  MINUTE,
  2 * MINUTE,
  5 * MINUTE,
  10 * MINUTE,
  15 * MINUTE,
  30 * MINUTE,
  HOUR,
  2 * HOUR,
  4 * HOUR,
  12 * HOUR,
];
const MAX_TICKS = 4;

/** Round clock times inside the session, at most four. */
export function axisTicks(start: number, end: number): Tick[] {
  if (end <= start) return [];
  const midnight = startOfDay(start);
  for (const step of STEPS) {
    const ticks: Tick[] = [];
    const first = midnight + Math.ceil((start - midnight) / step) * step;
    for (let t = first; t <= end && ticks.length <= MAX_TICKS; t += step) {
      ticks.push({ t, label: step < MINUTE ? clockSeconds(t) : clock(t) });
    }
    if (ticks.length <= MAX_TICKS) return ticks;
  }
  return [];
}

const round = (n: number) => Math.round(n * 1000) / 1000 || 0;

/** SVG path for the part of a circle from `from` to `to` (0 to 1, clockwise from the top). */
export function pieSlice(from: number, to: number, r: number): string | null {
  const share = to - from;
  if (share <= 0) return null;
  if (share >= 1) return `M ${-r} 0 A ${r} ${r} 0 1 1 ${r} 0 A ${r} ${r} 0 1 1 ${-r} 0 Z`;
  const point = (at: number) => {
    const angle = at * 2 * Math.PI;
    return `${round(r * Math.sin(angle))} ${round(-r * Math.cos(angle))}`;
  };
  const large = share > 0.5 ? 1 : 0;
  return `M 0 0 L ${point(from)} A ${r} ${r} 0 ${large} 1 ${point(to)} Z`;
}

/** Middle of a slice, `distance` from the centre. */
export function sliceMiddle(from: number, to: number, distance: number): { x: number; y: number } {
  const angle = (from + to) * Math.PI;
  return { x: round(distance * Math.sin(angle)), y: round(-distance * Math.cos(angle)) };
}
