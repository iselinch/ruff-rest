import type { Snapshot } from "./types";

export type Dot = "green" | "yellow" | "red";

export interface DotInput {
  hasUrl: boolean;
  streamOpen: boolean;
  /** How long the stream has been open, or closed. */
  sinceChangeMs: number;
  /** Time since the last update from the Pi. */
  lastEventAgeMs: number;
  snapshot: Pick<Snapshot, "online" | "warmingUp" | "source"> | null;
}

const LIMIT_MS = 10_000;

/** Colour of the status dot. Red is checked first, then yellow. */
export function dotStatus(input: DotInput): Dot {
  const { hasUrl, streamOpen, sinceChangeMs, lastEventAgeMs, snapshot } = input;
  if (!hasUrl) return "red";

  const settling = sinceChangeMs < LIMIT_MS;
  if (!streamOpen || !snapshot || !snapshot.online) return settling ? "yellow" : "red";
  // An online harness sends something every second, so silence means the connection is lost.
  if (lastEventAgeMs >= LIMIT_MS) return "red";

  return snapshot.warmingUp || snapshot.source === "sim" ? "yellow" : "green";
}

/** What a screen reader says for the dot. */
export const DOT_LABEL: Record<Dot, string> = {
  green: "Harness connected",
  yellow: "Harness connecting or simulated",
  red: "Harness offline",
};
