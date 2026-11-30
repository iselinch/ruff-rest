import { act, render, screen, userEvent } from "@testing-library/react-native";
import { Pressable, Text } from "react-native";

import * as api from "@/api";
import { LiveProvider } from "@/LiveContext";
import { SessionProvider, useSession } from "@/SessionContext";
import type { PiSession, Snapshot } from "@/types";

jest.mock("@/api");
const mocked = jest.mocked(api);

const T0 = new Date(2026, 10, 30, 12, 0).getTime();
let listener: api.LiveListener;
let user: ReturnType<typeof userEvent.setup>;

const snap = (change: Partial<Snapshot> = {}): Snapshot => ({
  online: true,
  source: "esp32",
  state: "resting",
  lastMessageAt: Date.now(),
  warmingUp: false,
  session: null,
  ...change,
});

const report = (change: Partial<PiSession> = {}): PiSession => ({
  id: 7,
  startedAt: T0,
  endedAt: T0 + 60_000,
  durationSeconds: 60,
  settleSeconds: null,
  restlessSeconds: 12,
  longestCalmSeconds: 30,
  offlineSeconds: 0,
  tip: "same",
  tipReason: "Reason from the Pi.",
  ...change,
});

function Probe() {
  const s = useSession();
  const calm = s.segments.filter((x) => x.state === "resting");
  return (
    <>
      <Text>{`status ${s.status}`}</Text>
      <Text>{`segments ${s.segments.length}`}</Text>
      <Text>{`calm ${calm.reduce((a, x) => a + x.end - x.start, 0) / 1000}`}</Text>
      <Text>{`last ${s.lastSession ? s.lastSession.totals.totalMs / 1000 : "none"}`}</Text>
      <Text>{`restless ${s.lastSession ? s.lastSession.totals.restlessMs / 1000 : "none"}`}</Text>
      <Text>{`tip ${s.lastSession?.tip?.title ?? "none"}`}</Text>
      {(["play", "pause", "stop"] as const).map((name) => (
        <Pressable key={name} accessibilityRole="button" onPress={s[name]}>
          <Text>{name}</Text>
        </Pressable>
      ))}
    </>
  );
}

const press = (name: string) => user.press(screen.getByRole("button", { name }));
const send = (change: Partial<Snapshot> = {}) => act(async () => listener.onSnapshot(snap(change)));

/** One live update per second. */
async function seconds(n: number, change: Partial<Snapshot> = {}) {
  for (let i = 0; i < n; i++) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });
    await send(change);
  }
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime, delay: null } as never);
  jest.resetAllMocks();
  mocked.hasUrl.mockReturnValue(true);
  mocked.subscribeLive.mockImplementation((l) => {
    listener = l;
    return () => {};
  });
  mocked.startSession.mockResolvedValue(7);
  mocked.endSession.mockResolvedValue(report());
  await render(
    <LiveProvider>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </LiveProvider>,
  );
  await act(async () => listener.onOpen());
  await send();
});

afterEach(() => jest.useRealTimers());

test("play starts a session on the Pi and collects readings", async () => {
  await press("play");
  await seconds(5);
  expect(screen.getByText("status running")).toBeOnTheScreen();
  expect(screen.getByText("segments 1")).toBeOnTheScreen();
  expect(mocked.startSession).toHaveBeenCalledTimes(1);
});

test("stop ends it on the Pi and uses the Pi's numbers and tip", async () => {
  await press("play");
  await seconds(5);
  await press("stop");
  expect(screen.getByText("status idle")).toBeOnTheScreen();
  expect(mocked.endSession).toHaveBeenCalledWith(7);
  expect(await screen.findByText("restless 12")).toBeOnTheScreen();
  expect(screen.getByText("tip Repeat the same length")).toBeOnTheScreen();
});

test("paused time is a hole, also when stopping while paused", async () => {
  await press("play");
  await seconds(5);
  await press("pause");
  expect(screen.getByText("status paused")).toBeOnTheScreen();
  await seconds(20, { state: "restless" });
  await press("stop");
  // The Pi's numbers and tip include the paused time, so they are not used.
  expect(screen.getByText("restless 0")).toBeOnTheScreen();
  expect(screen.getByText("tip none")).toBeOnTheScreen();
});

test("play after pause continues the same session", async () => {
  await press("play");
  await seconds(3);
  await press("pause");
  await seconds(3);
  await press("play");
  await seconds(3);
  expect(screen.getByText("segments 2")).toBeOnTheScreen();
  expect(mocked.startSession).toHaveBeenCalledTimes(1);
});

test("stop with no readings leaves the last session alone", async () => {
  mocked.startSession.mockRejectedValue(new Error("no contact"));
  await press("play");
  await press("stop");
  expect(screen.getByText("last none")).toBeOnTheScreen();
  expect(mocked.endSession).not.toHaveBeenCalled();
});

test("without the Pi the session still runs in the app", async () => {
  mocked.startSession.mockRejectedValue(new Error("no contact"));
  await press("play");
  await seconds(4);
  expect(screen.getByText("status running")).toBeOnTheScreen();
});

const running = { id: 9, startedAt: T0 - 5_000, settled: false };

test("a session already running on the Pi is picked up", async () => {
  await send({ session: running });
  expect(screen.getByText("status running")).toBeOnTheScreen();
  expect(mocked.startSession).not.toHaveBeenCalled();
});

test("a session ended on the other phone ends here too", async () => {
  await send({ session: running });
  await seconds(3, { session: running });
  await send({ session: null });
  expect(screen.getByText("status idle")).toBeOnTheScreen();
  expect(mocked.endSession).not.toHaveBeenCalled();
});

test("a failed stop is sent again and the session is not picked up again", async () => {
  mocked.endSession.mockRejectedValueOnce(new Error("no contact"));
  await send({ session: running });
  await press("stop");
  await send({ session: running });
  await seconds(1, { session: running });
  expect(screen.getByText("status idle")).toBeOnTheScreen();
  expect(mocked.endSession).toHaveBeenCalledTimes(2);
});

test("stopping before the Pi has answered still ends it on the Pi", async () => {
  let answer: (id: number) => void = () => {};
  mocked.startSession.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await press("play");
  await press("stop");
  expect(mocked.endSession).not.toHaveBeenCalled();
  await act(async () => answer(7));
  expect(mocked.endSession).toHaveBeenCalledWith(7);
});
