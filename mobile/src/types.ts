export type DogState = "resting" | "restless";
export type Source = "live" | "sample";

/** One classified second from the Pi. `t` is when the Pi received it, in ms. */
export interface Reading {
  t: number;
  state: DogState;
}

/** A stretch of time in one state. Times not covered by a segment have no data. */
export interface Segment {
  start: number;
  end: number;
  state: DogState;
}

/** A stretch the session was running. `end` is null while it still runs. */
export interface ActiveWindow {
  start: number;
  end: number | null;
}

export interface Totals {
  calmMs: number;
  restlessMs: number;
  /** Calm plus restless. Time without data and paused time are not in it. */
  totalMs: number;
  longestCalmMs: number;
  /** Calm part of totalMs, 0 to 1. Null when there is no data at all. */
  calmShare: number | null;
}

export interface Tip {
  title: string;
  text: string[];
  source: Source;
}

/** Set by the API or the samples, never worked out in the app. */
export type Pattern = "usual" | "irregular";

export interface Session {
  start: number;
  end: number;
  segments: Segment[];
  /** False when only totals per minute are known, so the stretches have no real start and end. */
  exactTimes: boolean;
  totals: Totals;
  /** When the Pi says the dog settled, or null if it did not. */
  settledAt: number | null;
  pattern: Pattern;
  source: Source;
  /** The Pi's next-step tip. Null when there is none to show. */
  tip: Tip | null;
  /** Personal bests the Pi says this session set or beat. Empty or missing when none. */
  newBests?: Milestone[];
}

/** One ended session from the Pi, as a row in the list of past sessions. */
export interface PastSession {
  id: number;
  start: number;
  end: number;
  totals: Totals;
  tip: Tip | null;
}

/** One page of past sessions. `next` goes in `before` to get the page after it. */
export interface PastPage {
  sessions: PastSession[];
  more: boolean;
  next: number | null;
}

export type Range = "today" | "1w" | "4w" | "3m";
export type LongRange = Exclude<Range, "today">;

export interface DayTotals {
  day: number;
  totals: Totals;
}

export interface RangeHistory {
  start: number;
  end: number;
  totals: Totals;
  days: DayTotals[];
  pattern: Pattern;
  source: Source;
}

export interface Dog {
  /** Short name used in sentences, such as "Marta was calm". */
  name: string;
  fullName: string;
  /** "13.02.2026", or "" when not given. */
  birthday: string;
  breed: string;
  motto: string;
  /** Where to load the owner's photo from, or null to show the drawn puppy. */
  photoUrl: string | null;
  source: Source;
}

/** What the owner fills in on the Profile screen. The birthday is as typed, "13.02.2026". */
export type DogInput = Omit<Dog, "source" | "photoUrl">;

/** A photo picked on the phone, to send to the Pi. */
export interface PhotoInput {
  base64: string;
  type: "image/jpeg" | "image/png";
}

/** The profile as the Pi stores it (GET and PUT /api/profile). */
export interface PiProfile {
  name: string;
  fullName: string;
  birthday: string | null;
  breed: string;
  motto: string;
  updatedAt: number;
  /** When the photo was last saved, or null if there is none. */
  photoUpdatedAt: number | null;
}

export interface AppNotification {
  id: string;
  at: number;
  title: string;
  text: string;
  source: Source;
}

/** What the Pi sends on every live update (app/src/server.js). */
export interface Snapshot {
  online: boolean;
  source: string | null;
  state: DogState | "unknown";
  lastMessageAt: number | null;
  warmingUp: boolean;
  session: PiLiveSession | null;
  history?: Reading[];
}

export interface PiLiveSession {
  id: number;
  startedAt: number;
  settled: boolean;
}

export interface PiSession {
  id: number;
  startedAt: number;
  endedAt: number | null;
  durationSeconds: number | null;
  settleSeconds: number | null;
  restlessSeconds: number | null;
  longestCalmSeconds: number | null;
  offlineSeconds: number | null;
  tip: string | null;
  tipReason: string | null;
  timeline?: PiMinute[];
  /** Only on one session's report: the personal bests it set or beat. */
  newBests?: Milestone[];
}

export interface PiMinute {
  minuteStart: number;
  restlessSeconds: number;
  dataSeconds: number;
}

// ---------- personal bests (GET /api/milestones) ----------

export type MilestoneKind = "homeAlone" | "longestRest" | "fastestSettle";

export interface Best {
  seconds: number;
  sessionId: number;
  at: number;
}

/** A time a best was set (previousSeconds null) or beaten. */
export interface Milestone extends Best {
  kind: MilestoneKind;
  previousSeconds: number | null;
}

export interface Milestones {
  bests: Record<MilestoneKind, Best | null>;
  /** Newest first. */
  updates: Milestone[];
  source: Source;
}
