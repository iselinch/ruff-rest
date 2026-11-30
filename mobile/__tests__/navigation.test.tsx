import { act, renderRouter, screen } from "expo-router/testing-library";
import { userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import * as api from "@/api";
import {
  sampleDog,
  sampleLastSession,
  sampleNotifications,
  sampleTip,
  sampleToday,
} from "@/sampleData";

import RootLayout from "../app/_layout";
import TabsLayout from "../app/(tabs)/_layout";
import Home from "../app/(tabs)/home";
import Profile from "../app/(tabs)/profile";
import Tips from "../app/(tabs)/tips";
import Training from "../app/(tabs)/training";
import Start from "../app/index";

jest.mock("@/api");
jest.mock("@expo-google-fonts/inter", () => ({ useFonts: () => [true, null] }));
jest.mock("@expo-google-fonts/irish-grover", () => ({}));
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));
const mocked = jest.mocked(api);

beforeEach(() => {
  const now = Date.now();
  mocked.hasUrl.mockReturnValue(false);
  mocked.subscribeLive.mockReturnValue(() => {});
  mocked.startSession.mockRejectedValue(new Error("no contact"));
  mocked.getLastSession.mockResolvedValue(sampleLastSession(now));
  mocked.getToday.mockResolvedValue(sampleToday(now));
  mocked.getTip.mockResolvedValue(sampleTip);
  mocked.getDog.mockResolvedValue(sampleDog);
  mocked.getNotifications.mockResolvedValue(sampleNotifications);
});

test("from Start, through every tab, with a session and back", async () => {
  jest.useFakeTimers();
  const user = userEvent.setup();
  const app = {
    _layout: RootLayout,
    index: Start,
    "(tabs)/_layout": TabsLayout,
    "(tabs)/home": Home,
    "(tabs)/training": Training,
    "(tabs)/profile": Profile,
    "(tabs)/tips": Tips,
  };
  await renderRouter(app);
  await act(async () => {});
  const tab = (name: string) => user.press(screen.getByRole("tab", { name }));

  await user.press(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Last session")).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Home", selected: true })).toBeOnTheScreen();

  await tab("Training");
  expect(await screen.findByText("History")).toBeOnTheScreen();
  await tab("Profile");
  expect(await screen.findByText("Marta Fure")).toBeOnTheScreen();
  await tab("Tips");
  expect(await screen.findByText("Marta has calmed down")).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Tips", selected: true })).toBeOnTheScreen();

  await tab("Home");
  await user.press(await screen.findByRole("button", { name: "Start a session" }));
  expect(await screen.findByText("Current session")).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Stop the session" }));
  expect(await screen.findByText("Last session")).toBeOnTheScreen();
  jest.useRealTimers();
});

test("the tab bar keeps its style", async () => {
  await renderRouter(
    {
      _layout: RootLayout,
      "(tabs)/_layout": TabsLayout,
      "(tabs)/home": Home,
      "(tabs)/training": Training,
      "(tabs)/profile": Profile,
      "(tabs)/tips": Tips,
    },
    { initialUrl: "/home" },
  );
  await act(async () => {});
  let node = screen.getByRole("tab", { name: "Home" }).parent;
  while (node && !StyleSheet.flatten(node.props.style)?.backgroundColor) node = node.parent;
  expect(StyleSheet.flatten(node?.props.style)).toMatchObject({
    backgroundColor: "#FCBA71",
    flexDirection: "row",
  });
});
