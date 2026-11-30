import type { Reading, Snapshot } from "./types";

// Collects the Pi's live updates. Pure, so it can be tested without a connection.

export interface Feed {
  streamOpen: boolean;
  /** When the stream last opened or closed, in phone time. */
  changedAt: number;
  lastEventAt: number;
  snapshot: Snapshot | null;
  /** In Pi time, oldest first. */
  readings: Reading[];
  /** Add this to a Pi time to get phone time. Null until the first update with data. */
  offset: number | null;
}

export type FeedAction =
  { type: "open" | "close"; at: number } | { type: "snapshot"; at: number; snapshot: Snapshot };

/** Enough for five hours at one reading per second. */
const MAX_READINGS = 18_000;

export const initialFeed = (now: number): Feed => ({
  streamOpen: false,
  changedAt: now,
  lastEventAt: now,
  snapshot: null,
  readings: [],
  offset: null,
});

export function reduceFeed(feed: Feed, action: FeedAction): Feed {
  if (action.type !== "snapshot") {
    const streamOpen = action.type === "open";
    // Failed retries report "close" again and again; only a real change restarts the clock.
    if (streamOpen === feed.streamOpen) return feed;
    if (streamOpen) {
      return { ...feed, streamOpen, changedAt: action.at, lastEventAt: action.at, snapshot: null };
    }
    // The connection was lost at the last update, also when the stream went silent before it closed.
    // With the harness already offline nothing gets better or worse, so its clock keeps running.
    let changedAt = action.at;
    if (feed.snapshot) changedAt = feed.snapshot.online ? feed.lastEventAt : feed.changedAt;
    return { ...feed, streamOpen, changedAt };
  }

  const { history, ...snapshot } = action.snapshot;
  const { online, state, lastMessageAt } = snapshot;
  const fresh: Reading[] = [...(history ?? [])];
  let offset = feed.offset;
  if (online && lastMessageAt !== null) {
    // The update may arrive late but never early, so the smallest difference is the best estimate.
    offset = Math.min(offset ?? Infinity, action.at - lastMessageAt);
    if (state !== "unknown") fresh.push({ t: lastMessageAt, state });
  }

  const readings = [...feed.readings];
  for (const reading of fresh) {
    const last = readings.at(-1);
    if (!last || reading.t > last.t) readings.push({ t: reading.t, state: reading.state });
  }
  return {
    ...feed,
    lastEventAt: action.at,
    snapshot,
    offset,
    readings: readings.slice(-MAX_READINGS),
  };
}

export function readingsInPhoneTime({ readings, offset }: Feed): Reading[] {
  return readings.map(({ t, state }) => ({ t: t + (offset ?? 0), state }));
}
