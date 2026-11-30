# Ruff Rest Mobile App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The seven `Nora_v1` screens as an Expo app, with a live current session and sample data for the rest.

**Architecture:** Pure functions turn the Pi's live states into segments, text and a dot colour. `api.ts` is the only
file that knows the Pi or the sample data. Two React contexts (live feed, session) feed presentational screens.

**Tech Stack:** Expo SDK 58, TypeScript, expo-router, react-native-svg, react-native-sse, jest-expo, RNTL 14.

**Spec:** `docs/superpowers/specs/2026-11-30-mobile-app-design.md`

## Global Constraints

- Routes in `mobile/app/`, shared code in `mobile/src/`. Native packages only through `npx expo install`.
- `View` / `Text` / `Pressable` / `StyleSheet.create`; no web elements.
- The app applies no threshold and classifies nothing.
- Figma wording ("calm"); corrected: "Ruff Rest", "Training", "Percent %", "Golden Retriever".
- Every pressable: role, spoken label, at least 44 pt. Text follows the system size.
- `EXPO_PUBLIC_API_URL` is the only setting. No secrets.
- Do not edit `app/`, the MQTT contract or `CLAUDE.md`. Use a local broker for tests. No commits unless Ben asks.

## Review Focus

1. Phone and Pi clocks differ: the session must still receive readings (Task 2).
2. The stream stalls without an error (Wi-Fi drop): the dot must turn red within 10 s (Task 1).
3. Reconnecting replays history: readings must not be counted twice (Task 2).
4. Stop right after play, with no readings: Home must not show "0 of 0" or divide by zero (Tasks 1, 4).
5. Stop while paused, or pause twice: the paused time stays a hole (Task 1).

**Backend part 2:** Tasks 2 and 4 follow the spec's "Update after approval" section. Extra tests in Task 2: a running Pi
session is picked up; a failed stop is retried and not picked up again; a session ended on the other phone ends here;
Pi numbers win over drawn segments; a paused session keeps the app's totals.

### Task 1: Pure functions

**Files:** Create `mobile/` (Expo project), `src/types.ts`, `src/segments.ts`, `src/status.ts`, `src/format.ts`;
tests in `mobile/__tests__/`.

**Produces:**
- `Reading { t: number; state: "resting" | "restless" }`, `Segment { start; end; state }`, `Window { start: number; end: number | null }`
- `Session { start; end; segments: Segment[]; pattern: "usual" | "irregular"; source: "live" | "sample" }`
- `buildSegments(readings: Reading[], windows: Window[], maxGapMs?: number): Segment[]`, default gap 10 000
- `summarize(segments): { calmMs; restlessMs; totalMs; longestCalmMs; calmShare }`, `calmShare` is `null` when total is 0
- `currentRun(segments, now, maxGapMs?): Segment | null`
- `dotStatus({ hasUrl, streamOpen, sinceChangeMs, lastEventAgeMs, snapshot }): "green" | "yellow" | "red"`
- `duration(ms)` → "15 minutes" / "40 seconds"; `shortDuration(ms)` → "15 min" / "40 s"; `clock(ms)` → "06:36"

- [ ] Scaffold from the Expo template; keep `.env.example`; move routes to `mobile/app/`; `npm test` runs.
- [ ] Tests first, then code. Assertions:
  - One state for 30 s gives one segment. Alternating states give contiguous segments.
  - A reading's time since the previous one counts as that reading's state; a gap over 10 s counts as neither.
  - Pause at 10 s, play at 20 s: nothing between 10 s and 20 s, and no segment spans it.
  - Readings before the first window are ignored. No readings gives `[]` and `calmShare === null`.
  - Dot: no URL red; closed 9.9 s yellow, 10 s red; `online: false` red after 10 s, yellow before;
    online but last event 10 s old red; warming up yellow; `sim` yellow; otherwise green.

### Task 2: Data layer

**Files:** Create `src/api.ts`, `src/sampleData.ts`, `src/LiveContext.tsx`, `src/SessionContext.tsx`; tests.

**Produces:**
- `subscribeLive(listener: LiveListener): () => void`, with `onOpen`, `onClose`, `onSnapshot`
- `getLastSession()`, `getHistory(range: "today" | "1w" | "4w" | "3m")`, `getDog()`, `getNotifications()`, `getTip()`: promises, each with `source`
- `useLive(): { readings; dot; hasData }`, readings in phone time
- `useSession(): { status: "idle" | "running" | "paused"; segments; startedAt; lastSession; play(); pause(); stop() }`

- [ ] Tests: every sample's totals equal the sum of its segments; a replayed history adds nothing;
  a Pi clock one hour off still fills the session; stop while paused keeps the hole; stop with no readings leaves `lastSession` unchanged.

### Task 3: Theme, assets, shared components

**Files:** `src/theme.ts`, `assets/figma/*`, `src/components/` (`TopBar`, `StatusDot`, `TabBar`, `SessionCard`,
`StairGraph`, `PieChart`, `Timeline`, `DayBars`, `TipCard`, `RoundButton`, `SampleCaption`, `DogArt`).

- [ ] Download each used asset from the Figma; crop dogs with the Figma's offsets.
- [ ] `StatusDot` test: each colour has the right spoken label. Geometry helpers (`stairPoints`, `pieSlices`) have unit tests.

### Task 4: Screens

**Files:** `app/_layout.tsx`, `app/index.tsx`, `app/(tabs)/_layout.tsx`, `home.tsx`, `training.tsx`, `profile.tsx`, `tips.tsx`; one test each.

- [ ] Start: both buttons go to Home. Home: play starts a session; "Percent %" / "Graph" / "Session overview" switch the view.
- [ ] Training: history when idle, with range tabs; live session when running, with 100 px pause and stop; red dot changes the heading.
- [ ] Profile, Tips: content shown; "Sample data" caption wherever the source is sample.

### Task 5: Verify

- [ ] `npm test`, `npm run lint`, `npx tsc --noEmit`, `npx expo-doctor`.
- [ ] Run the app against a local broker, the backend and the simulator; compare every screen with its Figma render;
  stop the simulator and see red; run the Android bundle export.
