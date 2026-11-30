import { clock, duration, partOf } from "./format";
import type { Segment, Session } from "./types";

// Sentences on the screens. The wording follows the Figma.

export const span = (start: number, end: number) => `${clock(start)} to ${clock(end)}`;

export function calmHeadline(name: string, calmMs: number, totalMs: number): string {
  return totalMs === 0
    ? "No data from the harness in this session"
    : `${name} was calm for ${partOf(calmMs, totalMs)}`;
}

export function sessionMessage({ settledAt, totals }: Session): string[] {
  if (totals.longestCalmMs === 0) return [];
  const settled = settledAt === null ? "" : `${clock(settledAt)} Settled down. `;
  return [`${settled}Calm for ${duration(totals.longestCalmMs)}, the longest stretch this session`];
}

/** `run` is the stretch the dog is in now, or null without fresh data. */
export function liveMessage(
  run: Segment | null,
  settled: boolean,
  longestCalmMs: number,
): string[] {
  const lines = settled ? ["Settled down"] : [];
  if (longestCalmMs === 0) return lines;
  const isLongest = run?.state === "resting" && run.end - run.start === longestCalmMs;
  return [
    ...lines,
    isLongest
      ? `Calm for ${duration(longestCalmMs)}, the longest stretch this session.`
      : `Longest calm stretch so far: ${duration(longestCalmMs)}.`,
  ];
}
