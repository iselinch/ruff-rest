import type { Snapshot } from "./types";

export type Dot = "green" | "yellow" | "red";

export interface DotInput {
  hasUrl: boolean;
  streamOpen: boolean;
  /** Time since the last update from the Pi. */
  lastEventAgeMs: number;
  snapshot: Pick<Snapshot, "online" | "session"> | null;
}

const LIMIT_MS = 10_000;

/**
 * Colour of the status dot: red when the phone gets no data from the harness,
 * yellow while a session is recording, green when connected. Red wins over yellow.
 */
export function dotStatus(input: DotInput): Dot {
  const { hasUrl, streamOpen, lastEventAgeMs, snapshot } = input;
  if (!hasUrl || !streamOpen || !snapshot || !snapshot.online) return "red";
  // An online harness sends something every second, so silence means the connection is lost.
  if (lastEventAgeMs >= LIMIT_MS) return "red";
  return snapshot.session ? "yellow" : "green";
}

/** What a screen reader says for the dot. */
export const DOT_LABEL: Record<Dot, string> = {
  green: "Harness connected",
  yellow: "Harness connected, recording a session",
  red: "Harness disconnected",
};
