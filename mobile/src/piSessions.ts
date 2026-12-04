import { minutesToSegments } from "./segments";
import type {
  LongRange,
  PastSession,
  PiSession,
  RangeHistory,
  Session,
  Tip,
  Totals,
} from "./types";

// Turns the Pi's session records into what the screens show. The numbers are the Pi's own.

const DAY_MS = 24 * 60 * 60 * 1000;
export const RANGE_DAYS: Record<LongRange, number> = { "1w": 7, "4w": 28, "3m": 90 };

/** Same titles as the Pi's own page (app/public/app.js). */
const TIP_TITLE: Record<string, string> = {
  longer: "Try a little longer next time",
  same: "Repeat the same length",
  shorter: "Go shorter next time",
  unknown: "No suggestion this time",
};

function tipFromPi({ tip, tipReason }: PiSession): Tip | null {
  const title = tip === null ? undefined : TIP_TITLE[tip];
  return title ? { title, text: tipReason ? [tipReason] : [], source: "live" } : null;
}

export function totalsFromPi(s: PiSession): Totals {
  const duration = s.durationSeconds ?? 0;
  const totalMs = Math.max(0, duration - (s.offlineSeconds ?? 0)) * 1000;
  const restlessMs = Math.min(totalMs, (s.restlessSeconds ?? 0) * 1000);
  const calmMs = totalMs - restlessMs;
  return {
    calmMs,
    restlessMs,
    totalMs,
    longestCalmMs: (s.longestCalmSeconds ?? 0) * 1000,
    calmShare: totalMs === 0 ? null : calmMs / totalMs,
  };
}

export function sessionFromPi(s: PiSession): Session {
  const end = s.endedAt ?? s.startedAt;
  return {
    start: s.startedAt,
    end,
    segments: minutesToSegments(s.timeline ?? [], s.startedAt, end),
    exactTimes: false,
    totals: totalsFromPi(s),
    settledAt: s.settleSeconds === null ? null : s.startedAt + s.settleSeconds * 1000,
    pattern: "usual",
    source: "live",
    tip: tipFromPi(s),
    newBests: s.newBests ?? [],
  };
}

/** The session that just ended here has more detail, so it is used until the Pi has a later one. */
export function newest(ended: Session | null, stored: Session | null): Session | null {
  if (!ended || !stored) return ended ?? stored;
  return stored.source === "live" && stored.start > ended.end ? stored : ended;
}

export function addTotals(all: Totals[]): Totals {
  const sum = (pick: (t: Totals) => number) => all.reduce((total, t) => total + pick(t), 0);
  const calmMs = sum((t) => t.calmMs);
  const totalMs = sum((t) => t.totalMs);
  return {
    calmMs,
    restlessMs: sum((t) => t.restlessMs),
    totalMs,
    longestCalmMs: Math.max(0, ...all.map((t) => t.longestCalmMs)),
    calmShare: totalMs === 0 ? null : calmMs / totalMs,
  };
}

export function startOfDay(ms: number): number {
  return new Date(ms).setHours(0, 0, 0, 0);
}

/** The newest session that ended today, or null. `sessions` is newest first. */
export function newestToday(sessions: PiSession[], now: number): PiSession | null {
  return sessions.find((s) => s.endedAt !== null && s.startedAt >= startOfDay(now)) ?? null;
}

/** Null when no session in the range has ended, so the caller can show the sample instead. */
export function rangeFromPi(
  sessions: PiSession[],
  range: LongRange,
  now: number,
): RangeHistory | null {
  const start = startOfDay(now - (RANGE_DAYS[range] - 1) * DAY_MS);
  const ended = sessions.filter((s) => s.endedAt !== null && s.startedAt >= start);
  if (ended.length === 0) return null;

  const perDay = new Map<number, Totals[]>();
  for (const s of ended) {
    const day = startOfDay(s.startedAt);
    perDay.set(day, [...(perDay.get(day) ?? []), totalsFromPi(s)]);
  }
  const days = [...perDay]
    .sort(([a], [b]) => a - b)
    .map(([day, totals]) => ({ day, totals: addTotals(totals) }));
  return {
    start,
    end: now,
    totals: addTotals(ended.map(totalsFromPi)),
    days,
    pattern: "usual",
    source: "live",
  };
}

/** The sessions that have ended, newest first, for the list of past sessions. */
export function pastFromPi(sessions: PiSession[]): PastSession[] {
  return sessions
    .filter((s): s is PiSession & { endedAt: number } => s.endedAt !== null)
    .sort((a, b) => b.startedAt - a.startedAt)
    .map((s) => ({
      id: s.id,
      start: s.startedAt,
      end: s.endedAt,
      totals: totalsFromPi(s),
      tip: tipFromPi(s),
    }));
}
