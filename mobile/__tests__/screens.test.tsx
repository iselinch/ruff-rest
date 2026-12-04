import { act, render, screen, userEvent } from "@testing-library/react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import * as ImagePicker from "expo-image-picker";

import * as api from "@/api";
import { DogProvider } from "@/DogContext";
import { LiveProvider } from "@/LiveContext";
import {
  sampleDog,
  sampleLastSession,
  sampleNotifications,
  sampleRange,
  sampleTip,
  sampleToday,
} from "@/sampleData";
import { SessionProvider } from "@/SessionContext";
import type { PastSession, Session, Snapshot } from "@/types";

import Home from "../app/(tabs)/home";
import Profile from "../app/(tabs)/profile";
import Tips from "../app/(tabs)/tips";
import Training from "../app/(tabs)/training";
import Start from "../app/index";
import Notifications from "../app/notifications";
import Today from "../app/today";

jest.mock("@/api");
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("expo-router", () => ({ useRouter: jest.fn(), useLocalSearchParams: jest.fn() }));
const mocked = jest.mocked(api);

const NOW = new Date(2026, 10, 30, 18, 0).getTime();
const router = { replace: jest.fn(), navigate: jest.fn(), back: jest.fn(), canGoBack: () => true };
let listener: api.LiveListener | undefined;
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

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, bottom: 0, left: 0, right: 0 },
};

/** With what app/_layout.tsx and expo-router put around every screen. */
const show = (ui: ReactElement) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <LiveProvider>
        <SessionProvider>
          <DogProvider>{ui}</DogProvider>
        </SessionProvider>
      </LiveProvider>
    </SafeAreaProvider>,
  );

const press = (name: string) => user.press(screen.getByRole("button", { name }));

async function seconds(n: number, change: Partial<Snapshot> | null = {}) {
  for (let i = 0; i < n; i++) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
      if (change) listener?.onSnapshot(snap(change));
    });
  }
}

async function connect(change: Partial<Snapshot> = {}) {
  await act(async () => {
    listener?.onOpen();
    listener?.onSnapshot(snap(change));
  });
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  user = userEvent.setup();
  jest.resetAllMocks();
  jest.mocked(useRouter).mockReturnValue(router as never);
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  mocked.hasUrl.mockReturnValue(true);
  mocked.subscribeLive.mockImplementation((l) => {
    listener = l;
    return () => {};
  });
  mocked.startSession.mockResolvedValue(7);
  mocked.endSession.mockResolvedValue(null);
  mocked.getLastSession.mockResolvedValue(sampleLastSession(NOW));
  mocked.getToday.mockResolvedValue(sampleToday(NOW));
  mocked.getRange.mockImplementation(async (range) => sampleRange(range, NOW));
  mocked.getTip.mockResolvedValue(sampleTip);
  mocked.getDog.mockResolvedValue(sampleDog);
  mocked.getNotifications.mockResolvedValue(sampleNotifications);
});

afterEach(() => jest.useRealTimers());

describe("Start", () => {
  test.each(["Create account", "Sign in"])("%s goes to Home", async (name) => {
    await show(<Start />);
    await press(name);
    expect(router.replace).toHaveBeenCalledWith("/home");
  });

  test("shows the sleeping dog without reading out the Zs", async () => {
    await show(<Start />);
    expect(screen.getByLabelText("A dog asleep in its bed")).toBeOnTheScreen();
    expect(screen.queryByText("Z")).toBeNull();
  });
});

describe("Home", () => {
  test("Past sessions opens the list of past sessions", async () => {
    await show(<Home />);
    await press("Past sessions");
    expect(router.navigate).toHaveBeenCalledWith("/sessions");
  });

  test("shows the last session, its message and the tip, and says it is sample data", async () => {
    await show(<Home />);
    expect(await screen.findByText("Marta was calm for 82 of 130 minutes")).toBeOnTheScreen();
    expect(screen.getByText("Home alone session, 12:06 to 14:16")).toBeOnTheScreen();
    expect(screen.getByText("Longest calm: 41 min")).toBeOnTheScreen();
    expect(screen.getByText("Make alone time a little tastier")).toBeOnTheScreen();
    expect(screen.getAllByText("Sample data")).toHaveLength(2);
  });

  test("a session from the Pi is not called sample data and shows the Pi's tip", async () => {
    const tip = { title: "Repeat the same length", text: ["Why."], source: "live" as const };
    const live: Session = { ...sampleLastSession(NOW), source: "live", tip };
    mocked.getLastSession.mockResolvedValue(live);
    await show(<Home />);
    expect(await screen.findByText("Repeat the same length")).toBeOnTheScreen();
    expect(screen.queryByText("Sample data")).toBeNull();
  });

  test("the buttons switch between graph, percent and overview", async () => {
    await show(<Home />);
    await screen.findByLabelText(/Graph of the session/);
    await press("Percent %");
    expect(screen.getByLabelText("Calm 63 percent, restless 37 percent")).toBeOnTheScreen();
    expect(screen.getByLabelText("Usual pattern")).toBeOnTheScreen();
    await press("Session overview");
    expect(screen.getByText("Kl 12:29 - 12:58")).toBeOnTheScreen();
    await press("Graph");
    expect(screen.getByLabelText(/Graph of the session/)).toBeOnTheScreen();
  });

  test("times the Pi does not record are not listed", async () => {
    const stored: Session = { ...sampleLastSession(NOW), source: "live", exactTimes: false };
    mocked.getLastSession.mockResolvedValue(stored);
    await show(<Home />);
    await screen.findByLabelText(/Graph of the session/);
    await press("Session overview");
    expect(screen.queryByText(/^Kl /)).toBeNull();
    expect(screen.getByText("12:06")).toBeOnTheScreen();
  });

  test("play starts a session and opens Training", async () => {
    await show(<Home />);
    await press("Start a session");
    expect(mocked.startSession).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith("/training");
  });

  test("a session without any data says so instead of 0 of 0", async () => {
    const totals = { calmMs: 0, restlessMs: 0, totalMs: 0, longestCalmMs: 0, calmShare: null };
    const empty: Session = { ...sampleLastSession(NOW), segments: [], totals };
    mocked.getLastSession.mockResolvedValue(empty);
    await show(<Home />);
    expect(await screen.findByText("No data from the harness in this session")).toBeOnTheScreen();
    await press("Percent %");
    expect(screen.queryByLabelText(/Calm \d+ percent/)).toBeNull();
  });
});

describe("Training while a session runs", () => {
  const running = { id: 9, startedAt: NOW, settled: false };

  test("follows the live states", async () => {
    await show(<Training />);
    await connect({ session: running });
    await seconds(20, { session: running });
    expect(screen.getByText("Marta has been calm the last 20 seconds")).toBeOnTheScreen();
    expect(
      screen.getByText("Calm for 20 seconds, the longest stretch this session."),
    ).toBeOnTheScreen();
    await seconds(5, { session: running, state: "restless" });
    expect(screen.getByText("Marta has been restless the last 5 seconds")).toBeOnTheScreen();
    expect(screen.getByText("Longest calm stretch so far: 20 seconds.")).toBeOnTheScreen();
  });

  test("says settled only when the Pi does", async () => {
    await show(<Training />);
    await connect({ session: running });
    await seconds(3, { session: running });
    expect(screen.queryByText("Settled down")).toBeNull();
    await seconds(1, { session: { ...running, settled: true } });
    expect(screen.getByText("Settled down")).toBeOnTheScreen();
  });

  test("a harness that goes offline turns the dot red and stops claiming calm", async () => {
    await show(<Training />);
    await connect({ session: running });
    await seconds(15, { session: running });
    expect(screen.getByLabelText("Harness connected, recording a session")).toBeOnTheScreen();
    await seconds(1, { session: running, online: false, state: "unknown" });
    expect(screen.getByLabelText("Harness disconnected")).toBeOnTheScreen();
    expect(screen.getByText("No data from the harness right now")).toBeOnTheScreen();
    expect(screen.queryByText(/has been calm/)).toBeNull();
  });

  test("silence from the Pi turns the dot red within 11 s", async () => {
    await show(<Training />);
    await connect({ session: running });
    await seconds(15, { session: running });
    await seconds(11, null);
    expect(screen.getByLabelText("Harness disconnected")).toBeOnTheScreen();
  });

  test("pause becomes continue, and stop ends it and opens Home", async () => {
    await show(<Training />);
    await connect({ session: running });
    await seconds(3, { session: running });
    await press("Pause the session");
    expect(screen.getByText("Session paused")).toBeOnTheScreen();
    await press("Continue the session");
    expect(screen.getByRole("button", { name: "Pause the session" })).toBeOnTheScreen();
    await press("Stop the session");
    expect(mocked.endSession).toHaveBeenCalledWith(9);
    expect(router.navigate).toHaveBeenCalledWith("/home");
  });
});

describe("Training without a session", () => {
  test("today shows the irregular pattern with the sad dog, pie and times", async () => {
    await show(<Training />);
    expect(await screen.findByLabelText("Irregular pattern")).toBeOnTheScreen();
    expect(screen.getByLabelText("Calm 42 percent, restless 58 percent")).toBeOnTheScreen();
    expect(screen.getByText("Kl 12:06 - 12:20")).toBeOnTheScreen();
    expect(screen.getByText("Sample data")).toBeOnTheScreen();
  });

  test("Graph and back", async () => {
    await show(<Training />);
    await screen.findByLabelText("Irregular pattern");
    await press("Graph");
    expect(screen.getByLabelText(/Graph of the session/)).toBeOnTheScreen();
    await press("Percent %");
    expect(screen.getByLabelText("Irregular pattern")).toBeOnTheScreen();
  });

  test("a longer range shows bars per day", async () => {
    await show(<Training />);
    await user.press(screen.getByRole("tab", { name: "Four weeks" }));
    expect(mocked.getRange).toHaveBeenCalledWith("4w", expect.any(Number));
    expect(await screen.findByText(/Marta was calm for \d+ of \d+ minutes/)).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^\d\d\/\d\d, calm/)).toHaveLength(7);
  });
});

test("Profile shows the dog and says it is sample data", async () => {
  await show(<Profile />);
  expect(await screen.findByText("Marta Fure")).toBeOnTheScreen();
  expect(screen.getByText("Golden Retriever")).toBeOnTheScreen();
  expect(screen.getByText("Sample data")).toBeOnTheScreen();
});

describe("Profile editing", () => {
  const edit = () => press("Edit my information");
  const field = (label: string) => screen.getByLabelText(label);

  test("saves the changes to the Pi and shows them", async () => {
    mocked.saveDog.mockImplementation(async (input) => ({
      ...input,
      photoUrl: null,
      source: "live",
    }));
    await show(<Profile />);
    await screen.findByText("Marta Fure");
    await edit();
    expect(field("Breed")).toHaveDisplayValue("Golden Retriever");
    await user.clear(field("Breed"));
    await user.type(field("Breed"), "Podengo");
    await press("Save");
    expect(mocked.saveDog).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Marta", breed: "Podengo" }),
      undefined,
    );
    expect(await screen.findByText("Podengo")).toBeOnTheScreen();
    expect(screen.queryByText("Sample data")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Breed")).not.toBeOnTheScreen();
  });

  test("cancel keeps the old profile and sends nothing", async () => {
    await show(<Profile />);
    await screen.findByText("Marta Fure");
    await edit();
    await user.clear(field("Breed"));
    await press("Cancel");
    expect(screen.getByText("Golden Retriever")).toBeOnTheScreen();
    expect(mocked.saveDog).not.toHaveBeenCalled();
  });

  test("an empty name is not sent", async () => {
    await show(<Profile />);
    await screen.findByText("Marta Fure");
    await edit();
    await user.clear(field("Name"));
    await press("Save");
    expect(screen.getByRole("alert")).toHaveTextContent("Write a name for your dog.");
    expect(mocked.saveDog).not.toHaveBeenCalled();
  });

  test("says so when the Pi cannot be reached, and keeps what was typed", async () => {
    mocked.saveDog.mockRejectedValue(new Error("no contact"));
    await show(<Profile />);
    await screen.findByText("Marta Fure");
    await edit();
    await user.type(field("Motto"), "!");
    await press("Save");
    expect(await screen.findByRole("alert")).toHaveTextContent(/Can't reach the harness hub/);
    expect(field("Motto")).toHaveDisplayValue("I am my owners 1 dog!");
  });
});

test.each([
  ["Tips and tricks", "/tips"],
  ["Daily updates", "/today"],
  ["Weekly summaries", "/training?range=1w"],
  ["Breakthroughs", "/breakthroughs"],
])("Profile's %s button opens %s", async (name, href) => {
  await show(<Profile />);
  await press(name);
  expect(router.navigate).toHaveBeenCalledWith(href);
});

test("Training opens on the week when asked to", async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ range: "1w" });
  await show(<Training />);
  expect(await screen.findByRole("tab", { name: "One week", selected: true })).toBeOnTheScreen();
  expect(mocked.getRange).toHaveBeenCalledWith("1w", expect.any(Number));
});

test("Notifications shows the notifications, with the dog's own name", async () => {
  mocked.getDog.mockResolvedValue({ ...sampleDog, name: "Pip", source: "live" });
  await show(<Notifications />);
  expect(await screen.findByText("Pip has calmed down")).toBeOnTheScreen();
  expect(screen.getByText("Wednesday kl 12.12")).toBeOnTheScreen();
  expect(screen.getAllByText("Sample data")).toHaveLength(4);
});

test("the dot is green for simulated data and red without an address", async () => {
  await show(<Profile />);
  await connect({ source: "sim" });
  expect(screen.getByLabelText("Harness connected")).toBeOnTheScreen();
  mocked.hasUrl.mockReturnValue(false);
  await seconds(1, null);
  expect(screen.getByLabelText("Harness disconnected")).toBeOnTheScreen();
});

const past = (id: number, startMin: number, tip: Session["tip"]): PastSession => ({
  id,
  start: NOW - startMin * 60_000,
  end: NOW - (startMin - 20) * 60_000,
  totals: {
    calmMs: 900_000,
    restlessMs: 300_000,
    totalMs: 1_200_000,
    longestCalmMs: 600_000,
    calmShare: 0.75,
  },
  tip,
});
const piTip = (title: string) => ({ title, text: [`Why: ${title}`], source: "live" as const });

describe("Profile changes reach every screen", () => {
  test("a new name shows on Home at once", async () => {
    mocked.saveDog.mockImplementation(async (input) => ({
      ...input,
      photoUrl: null,
      source: "live",
    }));
    await show(
      <>
        <Profile />
        <Home />
      </>,
    );
    expect(await screen.findByText("Marta was calm for 82 of 130 minutes")).toBeOnTheScreen();
    await press("Edit my information");
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Pip");
    await press("Save");
    expect(await screen.findByText("Pip was calm for 82 of 130 minutes")).toBeOnTheScreen();
  });

  test("a picked photo is shown and sent with the profile", async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({
      canceled: false,
      assets: [
        { uri: "file:///dog.jpg", base64: "/9j/AAA", mimeType: "image/jpeg", width: 3, height: 4 },
      ],
    });
    mocked.saveDog.mockImplementation(async (input) => ({
      ...input,
      photoUrl: "https://pi.example/api/profile/photo?v=1",
      source: "live",
    }));
    await show(<Profile />);
    await screen.findByText("Marta Fure");
    await press("Edit my information");
    await press("Add a photo");
    expect(screen.getByLabelText("The new photo")).toBeOnTheScreen();
    await press("Save");
    expect(mocked.saveDog).toHaveBeenCalledWith(expect.objectContaining({ name: "Marta" }), {
      uri: "file:///dog.jpg",
      base64: "/9j/AAA",
      type: "image/jpeg",
    });
    expect(await screen.findByLabelText("Photo of Marta")).toHaveProp("source", {
      uri: "https://pi.example/api/profile/photo?v=1",
    });
  });
});

describe("Tips", () => {
  test("shows the tip from each session, newest first, then a general tip", async () => {
    mocked.getPastSessions.mockResolvedValue({
      sessions: [
        past(1, 60, piTip("Repeat the same length")),
        past(2, 300, null),
        past(3, 600, piTip("Go shorter next time")),
      ],
      more: false,
      next: null,
    });
    await show(<Tips />);
    expect(await screen.findByText("Repeat the same length")).toBeOnTheScreen();
    expect(screen.getByText("Go shorter next time")).toBeOnTheScreen();
    expect(screen.getByText(/^Last session, 30\.11\.2026/)).toBeOnTheScreen();
    expect(screen.getByText(sampleTip.title)).toBeOnTheScreen();
    expect(screen.getByText(/suggestion, not a diagnosis/)).toBeOnTheScreen();
    await press("Notifications");
    expect(router.navigate).toHaveBeenCalledWith("/notifications");
  });

  test("Home says the tip is from the last session", async () => {
    mocked.getLastSession.mockResolvedValue({
      ...sampleLastSession(NOW),
      tip: piTip("Repeat the same length"),
    });
    await show(<Home />);
    expect(await screen.findByText("From your last session")).toBeOnTheScreen();
  });
});

describe("Today", () => {
  test("adds up today's sessions and lists each with its tip", async () => {
    mocked.getTodaySessions.mockResolvedValue([
      past(1, 60, piTip("Repeat the same length")),
      past(2, 300, null),
    ]);
    await show(<Today />);
    expect(await screen.findByText("2 sessions, 40 minutes alone")).toBeOnTheScreen();
    expect(screen.getByText("Marta was calm for 30 of 40 minutes")).toBeOnTheScreen();
    expect(screen.getByText("Longest calm stretch today: 10 minutes")).toBeOnTheScreen();
    expect(screen.getByText("Tip: Repeat the same length")).toBeOnTheScreen();
    await user.press(
      screen.getAllByRole("button", { name: /Marta was calm for 15 of 20 minutes/ })[0],
    );
    expect(router.navigate).toHaveBeenCalledWith("/sessions/1");
  });

  test("says when there is nothing yet, or the Pi is out of reach", async () => {
    mocked.getTodaySessions.mockResolvedValueOnce([]);
    await show(<Today />);
    expect(await screen.findByText(/No alone sessions yet today/)).toBeOnTheScreen();
    screen.unmount();
    mocked.getTodaySessions.mockResolvedValueOnce(null);
    await show(<Today />);
    expect(await screen.findByText(/Could not reach the Pi/)).toBeOnTheScreen();
  });
});
