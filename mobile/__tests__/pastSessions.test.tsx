import { render, screen, userEvent } from "@testing-library/react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import * as api from "@/api";
import { DogProvider } from "@/DogContext";
import { LiveProvider } from "@/LiveContext";
import { sampleDog, sampleLastSession } from "@/sampleData";
import type { PastPage, PastSession, Session } from "@/types";

import PastSessionsScreen from "../app/sessions/index";
import PastSessionScreen from "../app/sessions/[id]";

jest.mock("@/api");
jest.mock("expo-router", () => ({ useRouter: jest.fn(), useLocalSearchParams: jest.fn() }));
const mocked = jest.mocked(api);

const NOW = new Date(2026, 11, 3, 18, 0).getTime();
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

const past: PastSession = {
  id: 4,
  start: new Date(2026, 11, 3, 14, 2).getTime(),
  end: new Date(2026, 11, 3, 14, 22).getTime(),
  totals: {
    calmMs: 900_000,
    restlessMs: 300_000,
    totalMs: 1_200_000,
    longestCalmMs: 600_000,
    calmShare: 0.75,
  },
  tip: { title: "Repeat the same length", text: ["Why."], source: "live" },
};

const pageOf = (sessions: PastSession[], more = false): PastPage => ({
  sessions,
  more,
  next: sessions.at(-1)?.start ?? null,
});

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(useRouter).mockReturnValue(router as never);
  jest.mocked(useLocalSearchParams).mockReturnValue({ id: "4" });
  mocked.hasUrl.mockReturnValue(true);
  mocked.subscribeLive.mockReturnValue(() => {});
  mocked.getDog.mockResolvedValue(sampleDog);
});

describe("Past sessions", () => {
  test("lists the Pi's sessions, and a tap opens one", async () => {
    mocked.getPastSessions.mockResolvedValue(pageOf([past]));
    await show(<PastSessionsScreen />);
    expect(await screen.findByText("03.12.2026, 14:02 to 14:22")).toBeOnTheScreen();
    expect(screen.getByText("Marta was calm for 15 of 20 minutes")).toBeOnTheScreen();
    expect(screen.getByText("Repeat the same length")).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: /^03\.12\.2026/ }));
    expect(router.navigate).toHaveBeenCalledWith("/sessions/4");
  });

  test("Show more adds the next 10 below the ones shown", async () => {
    const older: PastSession = {
      ...past,
      id: 3,
      start: past.start - 86_400_000,
      end: past.end - 86_400_000,
      tip: null,
    };
    mocked.getPastSessions
      .mockResolvedValueOnce(pageOf([past], true))
      .mockResolvedValueOnce(pageOf([older]));
    await show(<PastSessionsScreen />);
    await userEvent.press(await screen.findByRole("button", { name: "Show more" }));
    expect(mocked.getPastSessions).toHaveBeenLastCalledWith(past.start);
    expect(await screen.findByText("02.12.2026, 14:02 to 14:22")).toBeOnTheScreen();
    expect(screen.getByText("03.12.2026, 14:02 to 14:22")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  test("the date and time are in the darker brown", async () => {
    mocked.getPastSessions.mockResolvedValue(pageOf([past]));
    await show(<PastSessionsScreen />);
    const when = await screen.findByText("03.12.2026, 14:02 to 14:22");
    expect(when).toHaveStyle({ color: "#6B3C18" });
  });

  test("says so when there are none yet", async () => {
    mocked.getPastSessions.mockResolvedValue(pageOf([]));
    await show(<PastSessionsScreen />);
    expect(await screen.findByText(/No sessions yet/)).toBeOnTheScreen();
  });

  test("the Pi out of reach gives a message and a retry that works", async () => {
    mocked.getPastSessions.mockResolvedValueOnce(null).mockResolvedValueOnce(pageOf([past]));
    await show(<PastSessionsScreen />);
    expect(await screen.findByText(/Could not reach the Pi/)).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Repeat the same length")).toBeOnTheScreen();
  });

  test("without the Pi's address nothing is fetched", async () => {
    mocked.hasUrl.mockReturnValue(false);
    mocked.getPastSessions.mockResolvedValue(null);
    await show(<PastSessionsScreen />);
    expect(await screen.findByText(/does not know the Pi's address/)).toBeOnTheScreen();
  });

  test("back goes back", async () => {
    mocked.getPastSessions.mockResolvedValue(pageOf([]));
    await show(<PastSessionsScreen />);
    await userEvent.press(await screen.findByRole("button", { name: "Back" }));
    expect(router.back).toHaveBeenCalled();
  });
});

describe("One past session", () => {
  test("shows its report and the tip as a suggestion", async () => {
    const session: Session = {
      ...sampleLastSession(NOW),
      source: "live",
      tip: { title: "Go shorter next time", text: ["Reason."], source: "live" },
    };
    mocked.getSession.mockResolvedValue(session);
    await show(<PastSessionScreen />);
    expect(await screen.findByText("Marta was calm for 82 of 130 minutes")).toBeOnTheScreen();
    expect(mocked.getSession).toHaveBeenCalledWith(4);
    expect(screen.getByText("Go shorter next time")).toBeOnTheScreen();
    expect(screen.getByText(/This is a suggestion, not a diagnosis/)).toBeOnTheScreen();
    expect(screen.queryByText("Sample data")).toBeNull();
  });

  test("a session the Pi cannot give shows a retry", async () => {
    mocked.getSession.mockResolvedValue(null);
    await show(<PastSessionScreen />);
    expect(await screen.findByText("Could not load this session from the Pi.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try again" })).toBeOnTheScreen();
  });
});
