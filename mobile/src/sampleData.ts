import { addTotals, RANGE_DAYS, startOfDay } from "./piSessions";
import { summarize } from "./segments";
import type {
  AppNotification,
  Dog,
  DogState,
  LongRange,
  Milestones,
  Pattern,
  RangeHistory,
  Segment,
  Session,
  Tip,
  Totals,
} from "./types";

// Made-up data in the look of the Figma (Nora_v1), for what the Pi cannot give yet.
// Everything here carries source "sample" so the screens can say so.

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

/** Stretches of minutes, starting restless and then alternating. */
function segmentsFrom(start: number, minutes: number[]): Segment[] {
  let at = start;
  return minutes.map((length, i) => {
    const state: DogState = i % 2 === 0 ? "restless" : "resting";
    const segment = { start: at, end: at + length * MIN, state };
    at = segment.end;
    return segment;
  });
}

function sampleSession(now: number, minutes: number[], pattern: Pattern): Session {
  const start = startOfDay(now) + (12 * 60 + 6) * MIN;
  const segments = segmentsFrom(start, minutes);
  const firstCalm = segments.find((s) => s.state === "resting");
  return {
    start,
    end: segments[segments.length - 1].end,
    segments,
    exactTimes: true,
    totals: summarize(segments),
    settledAt: firstCalm?.start ?? null,
    pattern,
    source: "sample",
    tip: null,
  };
}

export const sampleLastSession = (now: number): Session =>
  sampleSession(now, [23, 29, 7, 41, 7, 12, 11], "usual");

export const sampleToday = (now: number): Session =>
  sampleSession(now, [14, 8, 7, 11, 9, 7, 6], "irregular");

/** Days before today, session length in minutes, calm minutes, longest calm stretch in minutes. */
const SAMPLE_DAYS: [number, number, number, number][] = [
  [80, 180, 88, 22],
  [66, 190, 97, 25],
  [52, 205, 112, 31],
  [38, 200, 110, 38],
  [27, 210, 160, 47],
  [24, 240, 149, 41],
  [21, 215, 178, 62],
  [16, 230, 145, 39],
  [10, 228, 185, 70],
  [6, 235, 214, 84],
  [3, 220, 171, 55],
  [1, 225, 155, 52],
];

export function sampleRange(range: LongRange, now: number): RangeHistory {
  const today = startOfDay(now);
  const days = SAMPLE_DAYS.filter(([ago]) => ago < RANGE_DAYS[range]).map(
    ([ago, length, calm, longest]) => {
      const totals: Totals = {
        calmMs: calm * MIN,
        restlessMs: (length - calm) * MIN,
        totalMs: length * MIN,
        longestCalmMs: longest * MIN,
        calmShare: calm / length,
      };
      return { day: startOfDay(today - ago * DAY), totals };
    },
  );
  return {
    start: startOfDay(today - (RANGE_DAYS[range] - 1) * DAY),
    end: now,
    totals: addTotals(days.map((d) => d.totals)),
    days,
    pattern: "usual",
    source: "sample",
  };
}

export const sampleTip: Tip = {
  title: "Make alone time a little tastier",
  text: [
    "Give your dog a stuffed Kong or lick mat while you practise short trips out.",
    "Try it together first, then slowly build up the alone time as your dog gets comfortable.",
  ],
  source: "sample",
};

export const sampleDog: Dog = {
  name: "Marta",
  fullName: "Marta Fure",
  birthday: "13.02.2026",
  breed: "Golden Retriever",
  motto: "I am my owners 1 dog",
  photoUrl: null,
  source: "sample",
};

const personalBest = (id: string): AppNotification => ({
  id,
  at: new Date(2026, 10, 18, 12, 54).getTime(),
  title: "Marta has a new personal best!",
  text: "Marta has been calm for 41 minutes. This is a new personal best",
  source: "sample",
});

export const sampleNotifications: AppNotification[] = [
  personalBest("1"),
  {
    id: "2",
    at: new Date(2026, 10, 18, 12, 12).getTime(),
    title: "Marta has calmed down",
    text: "Marta is now calm after moving for 14 minutes.",
    source: "sample",
  },
  personalBest("3"),
  personalBest("4"),
];

const nov = (day: number, hour: number, minute: number) =>
  new Date(2026, 10, day, hour, minute).getTime();

export const sampleMilestones: Milestones = {
  bests: {
    homeAlone: { seconds: 45 * 60, sessionId: 3, at: nov(18, 12, 54) },
    longestRest: { seconds: 41 * 60, sessionId: 3, at: nov(18, 12, 54) },
    fastestSettle: { seconds: 4 * 60, sessionId: 2, at: nov(16, 10, 30) },
  },
  updates: [
    {
      kind: "homeAlone",
      seconds: 45 * 60,
      previousSeconds: 30 * 60,
      sessionId: 3,
      at: nov(18, 12, 54),
    },
    {
      kind: "longestRest",
      seconds: 41 * 60,
      previousSeconds: 22 * 60,
      sessionId: 3,
      at: nov(18, 12, 54),
    },
    {
      kind: "fastestSettle",
      seconds: 4 * 60,
      previousSeconds: 7 * 60,
      sessionId: 2,
      at: nov(16, 10, 30),
    },
    {
      kind: "homeAlone",
      seconds: 30 * 60,
      previousSeconds: null,
      sessionId: 1,
      at: nov(14, 9, 40),
    },
    {
      kind: "longestRest",
      seconds: 22 * 60,
      previousSeconds: null,
      sessionId: 1,
      at: nov(14, 9, 40),
    },
    {
      kind: "fastestSettle",
      seconds: 7 * 60,
      previousSeconds: null,
      sessionId: 1,
      at: nov(14, 9, 40),
    },
  ],
  source: "sample",
};
