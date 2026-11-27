---
name: rn-testing
description: Use when writing or running tests for the React Native (Expo) app in mobile/ — unit tests, component/screen tests with React Native Testing Library, mocking the API or native modules, or end-to-end flows with Maestro.
---

# Testing the Expo app

## Layers

| Layer | Tool | What it tests |
|---|---|---|
| Logic | Jest (`jest-expo` preset) | Formatting durations, turning API data into report text, api.ts with fetch mocked |
| Screens | **React Native Testing Library** (`@testing-library/react-native`) | A screen renders the right text, buttons call the right API |
| End to end | **Maestro** (YAML flows, runs on emulator/phone) | Leaving now → live state → I'm home → report |
| By hand | Expo Go / dev build on a real phone | Look, feel, push notifications |

There is no browser DOM: no Playwright, Cypress or jsdom. RNTL renders to a test renderer instead.

## Setup (mobile/)

```bash
npx expo install jest-expo jest @testing-library/react-native -- --save-dev
```

`package.json`: `"scripts": { "test": "jest" }, "jest": { "preset": "jest-expo" }`

## Writing screen tests

```tsx
import { render, screen, fireEvent } from "@testing-library/react-native";
import Home from "../app/index";

jest.mock("../src/api", () => ({ startSession: jest.fn().mockResolvedValue({ id: 1 }) }));

test("Leaving now starts a session", async () => {
  render(<Home />);
  fireEvent.press(screen.getByRole("button", { name: "Leaving now" }));
  expect(await screen.findByText(/since you left/i)).toBeOnTheScreen();
});
```

- Query by what the user sees: `getByRole`, `getByText`, `getByLabelText`. Use `testID` only as a last resort.
- Mock `src/api.ts`, never the network itself. Mock `react-native-sse` with a fake that emits events.
- Native modules (notifications, secure store) are mocked by `jest-expo` or with `jest.mock`.
- Use `findBy*` (async) for anything that appears after a fetch.

## Maestro (optional, for the demo flow)

`mobile/.maestro/session.yaml`:

```yaml
appId: no.ntnu.wotdog
---
- launchApp
- tapOn: "Leaving now"
- assertVisible: "Resting|Restless"
- tapOn: "I'm home"
- assertVisible: "This is a suggestion, not a diagnosis."
```

Run with `maestro test mobile/.maestro/` while the backend replays recorded data.

## Checklist before finishing

- [ ] `npm test` passes in mobile/
- [ ] New screen has at least one RNTL test of its main action
- [ ] Looked at it on a real phone or emulator (tests don't show layout bugs)
