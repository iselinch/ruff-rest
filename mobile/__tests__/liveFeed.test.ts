import { initialFeed, readingsInPhoneTime, reduceFeed, type FeedAction } from "@/liveFeed";
import type { Snapshot } from "@/types";

const snap = (change: Partial<Snapshot> = {}): Snapshot => ({
  online: true,
  source: "esp32",
  state: "resting",
  lastMessageAt: 1_000_000,
  warmingUp: false,
  session: null,
  ...change,
});

const play = (...actions: FeedAction[]) => actions.reduce(reduceFeed, initialFeed(0));

test("each live update adds one reading", () => {
  const feed = play(
    { type: "open", at: 1_000_000 },
    { type: "snapshot", at: 1_000_000, snapshot: snap() },
    { type: "snapshot", at: 1_001_000, snapshot: snap({ lastMessageAt: 1_001_000 }) },
  );
  expect(readingsInPhoneTime(feed).map((r) => r.t)).toEqual([1_000_000, 1_001_000]);
});

test("an update without new data (a session started) adds nothing", () => {
  const feed = play(
    { type: "snapshot", at: 1_000_000, snapshot: snap() },
    { type: "snapshot", at: 1_000_400, snapshot: snap() },
  );
  expect(feed.readings).toHaveLength(1);
});

test("history replayed on reconnect is not counted twice", () => {
  const history = [
    { t: 998_000, state: "resting" as const },
    { t: 999_000, state: "restless" as const },
    { t: 1_000_000, state: "resting" as const },
  ];
  const first: FeedAction = { type: "snapshot", at: 1_000_000, snapshot: snap({ history }) };
  const feed = play(
    first,
    { type: "close", at: 1_000_500 },
    { type: "open", at: 1_002_000 },
    { ...first, at: 1_002_000 },
  );
  expect(feed.readings).toHaveLength(3);
});

test("a Pi clock one hour off is moved to phone time", () => {
  const hour = 3_600_000;
  const feed = play(
    { type: "snapshot", at: 1_000_000, snapshot: snap({ lastMessageAt: 1_000_000 - hour }) },
    { type: "snapshot", at: 1_001_000, snapshot: snap({ lastMessageAt: 1_001_000 - hour }) },
  );
  expect(readingsInPhoneTime(feed).map((r) => r.t)).toEqual([1_000_000, 1_001_000]);
});

test("a slow first update does not keep the readings late", () => {
  const feed = play(
    { type: "snapshot", at: 1_008_000, snapshot: snap({ lastMessageAt: 1_000_000 }) },
    { type: "snapshot", at: 1_008_100, snapshot: snap({ lastMessageAt: 1_008_000 }) },
  );
  expect(readingsInPhoneTime(feed).map((r) => r.t)).toEqual([1_000_100, 1_008_100]);
});

test("an offline harness adds nothing", () => {
  const feed = play({
    type: "snapshot",
    at: 1_000_000,
    snapshot: snap({ online: false, state: "unknown" }),
  });
  expect(feed.readings).toHaveLength(0);
});

test("a stalled stream counts as lost from its last update, not from when it was closed", () => {
  const feed = play(
    { type: "open", at: 1_000_000 },
    { type: "snapshot", at: 1_000_000, snapshot: snap() },
    { type: "close", at: 1_010_000 },
  );
  expect(feed.changedAt).toBe(1_000_000);
});

test("reopening forgets the old status until a new update comes", () => {
  const feed = play(
    { type: "open", at: 1_000_000 },
    { type: "snapshot", at: 1_000_000, snapshot: snap() },
    { type: "close", at: 1_001_000 },
    { type: "open", at: 1_005_000 },
  );
  expect(feed.snapshot).toBeNull();
  expect(feed.changedAt).toBe(1_005_000);
});

test("failed retries do not restart the 10 s", () => {
  const feed = play(
    { type: "close", at: 3_000 },
    { type: "close", at: 6_000 },
    { type: "close", at: 9_000 },
  );
  expect(feed.changedAt).toBe(0);
});

test("losing the Pi while the harness is offline does not restart the 10 s", () => {
  const offline = snap({ online: false, state: "unknown" });
  const feed = play(
    { type: "open", at: 1_000_000 },
    { type: "snapshot", at: 1_000_000, snapshot: offline },
    { type: "close", at: 1_060_000 },
  );
  expect(feed.changedAt).toBe(1_000_000);
});
