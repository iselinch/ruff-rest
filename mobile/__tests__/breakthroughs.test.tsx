import { render, screen, userEvent } from "@testing-library/react-native";
import { useRouter } from "expo-router";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import * as api from "@/api";
import { NewBestsCard } from "@/components/NewBestsCard";
import { DogProvider } from "@/DogContext";
import { LiveProvider } from "@/LiveContext";
import { milestoneLine } from "@/milestoneWords";
import { sampleDog, sampleLastSession, sampleMilestones, sampleTip } from "@/sampleData";
import { SessionProvider } from "@/SessionContext";
import type { Milestone, Milestones } from "@/types";

import Home from "../app/(tabs)/home";
import Breakthroughs from "../app/breakthroughs";

jest.mock("@/api");
jest.mock("expo-router", () => ({ useRouter: jest.fn(), useLocalSearchParams: jest.fn() }));
const mocked = jest.mocked(api);
const router = { navigate: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, bottom: 0, left: 0, right: 0 },
};
const show = (ui: ReactElement) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <LiveProvider>
        <DogProvider>{ui}</DogProvider>
      </LiveProvider>
    </SafeAreaProvider>,
  );

const AT = new Date(2026, 11, 3, 14, 22).getTime();
const beaten: Milestone = {
  kind: "longestRest",
  seconds: 25 * 60,
  previousSeconds: 18 * 60,
  sessionId: 7,
  at: AT,
};

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(useRouter).mockReturnValue(router as never);
  mocked.hasUrl.mockReturnValue(true);
  mocked.subscribeLive.mockReturnValue(() => {});
  mocked.getDog.mockResolvedValue(sampleDog);
});

describe("Breakthroughs", () => {
  test("shows the Pi's bests and updates, and a tap opens that session", async () => {
    const live: Milestones = {
      bests: {
        homeAlone: { seconds: 40 * 60, sessionId: 5, at: AT - 86_400_000 },
        longestRest: { seconds: 25 * 60, sessionId: 7, at: AT },
        fastestSettle: null,
      },
      updates: [beaten],
      source: "live",
    };
    mocked.getMilestones.mockResolvedValue(live);
    await show(<Breakthroughs />);
    expect(await screen.findByText("Longest time home alone")).toBeOnTheScreen();
    expect(screen.getByText("40 minutes")).toBeOnTheScreen();
    expect(screen.getByText("25 minutes")).toBeOnTheScreen();
    expect(screen.getByText("Not set yet")).toBeOnTheScreen();
    expect(screen.getByText("Set on 03.12.2026")).toBeOnTheScreen();
    expect(screen.queryByText("Sample data")).not.toBeOnTheScreen();

    await userEvent.press(screen.getByRole("button", { name: /^New personal best/ }));
    expect(router.navigate).toHaveBeenCalledWith("/sessions/7");
  });

  test("says when there are no bests yet", async () => {
    mocked.getMilestones.mockResolvedValue({
      bests: { homeAlone: null, longestRest: null, fastestSettle: null },
      updates: [],
      source: "live",
    });
    await show(<Breakthroughs />);
    expect(await screen.findByText(/after the first home-alone session/)).toBeOnTheScreen();
    expect(screen.getAllByText("Not set yet")).toHaveLength(3);
  });

  test("marks the sample, and its updates open nothing", async () => {
    mocked.getMilestones.mockResolvedValue(sampleMilestones);
    await show(<Breakthroughs />);
    expect(await screen.findByText("Sample data")).toBeOnTheScreen();
    expect(screen.getAllByText("First record")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /^New personal best/ })).not.toBeOnTheScreen();
  });
});

test("Home shows the new best of the last session and leads to Breakthroughs", async () => {
  const last = { ...sampleLastSession(AT), source: "live" as const, newBests: [beaten] };
  mocked.getLastSession.mockResolvedValue(last);
  mocked.getTip.mockResolvedValue(sampleTip);
  mocked.getDog.mockResolvedValue(sampleDog);
  await show(
    <SessionProvider>
      <Home />
    </SessionProvider>,
  );
  expect(await screen.findByText("New personal best!")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole("button", { name: "See breakthroughs" }));
  expect(router.navigate).toHaveBeenCalledWith("/breakthroughs");
});

describe("New personal best card", () => {
  test("lists what the session beat and opens Breakthroughs", async () => {
    const onOpen = jest.fn();
    await render(<NewBestsCard bests={[beaten]} onOpen={onOpen} />);
    expect(screen.getByText("New personal best!")).toBeOnTheScreen();
    expect(
      screen.getByText("Rested for 25 minutes in a row, up from 18 minutes"),
    ).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "See breakthroughs" }));
    expect(onOpen).toHaveBeenCalled();
  });

  test("shows nothing when no best was set", async () => {
    await render(<NewBestsCard bests={[]} />);
    expect(screen.queryByText(/personal best/)).not.toBeOnTheScreen();
  });
});

test.each<[Milestone, string]>([
  [{ ...beaten, kind: "homeAlone", previousSeconds: null }, "Home alone for 25 minutes"],
  [
    { ...beaten, kind: "fastestSettle", seconds: 150, previousSeconds: 240 },
    "Settled after 2 minutes, down from 4 minutes",
  ],
])("milestone wording %#", (m, line) => {
  expect(milestoneLine(m)).toBe(line);
});
