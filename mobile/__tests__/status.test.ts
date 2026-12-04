import { dotStatus, type DotInput } from "@/status";

const snapshot = { online: true, session: null };
const recording = { online: true, session: { id: 1, startedAt: 0, settled: false } };
const good: DotInput = { hasUrl: true, streamOpen: true, lastEventAgeMs: 500, snapshot };

test.each<[string, Partial<DotInput>, string]>([
  ["connected, no session", {}, "green"],
  ["connected and recording a session", { snapshot: recording }, "yellow"],
  ["no URL", { hasUrl: false }, "red"],
  ["stream not open", { streamOpen: false }, "red"],
  ["open but nothing received yet", { snapshot: null }, "red"],
  ["stream stalled without an error", { lastEventAgeMs: 10_000 }, "red"],
  ["harness offline", { snapshot: { ...snapshot, online: false } }, "red"],
  ["harness offline during a session", { snapshot: { ...recording, online: false } }, "red"],
])("%s", (_name, change, expected) => {
  expect(dotStatus({ ...good, ...change })).toBe(expected);
});
