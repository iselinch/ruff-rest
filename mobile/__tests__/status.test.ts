import { dotStatus, type DotInput } from "@/status";

const snapshot = { online: true, warmingUp: false, source: "esp32" };
const good: DotInput = {
  hasUrl: true,
  streamOpen: true,
  sinceChangeMs: 60_000,
  lastEventAgeMs: 500,
  snapshot,
};

test.each<[string, Partial<DotInput>, string]>([
  ["everything is fine", {}, "green"],
  ["no URL", { hasUrl: false }, "red"],
  ["connecting for 9.9 s", { streamOpen: false, sinceChangeMs: 9_900 }, "yellow"],
  ["no contact for 10 s", { streamOpen: false, sinceChangeMs: 10_000 }, "red"],
  ["open but nothing received yet", { snapshot: null, sinceChangeMs: 1_000 }, "yellow"],
  ["open for 10 s and nothing received", { snapshot: null, sinceChangeMs: 10_000 }, "red"],
  ["stream stalled without an error", { lastEventAgeMs: 10_000 }, "red"],
  ["warming up", { snapshot: { ...snapshot, warmingUp: true } }, "yellow"],
  ["simulated data", { snapshot: { ...snapshot, source: "sim" } }, "yellow"],
  ["harness offline", { snapshot: { ...snapshot, online: false } }, "red"],
  [
    "harness offline just after connecting",
    { sinceChangeMs: 9_900, snapshot: { ...snapshot, online: false } },
    "yellow",
  ],
])("%s", (_name, change, expected) => {
  expect(dotStatus({ ...good, ...change })).toBe(expected);
});
