# Ruff Rest mobile app: design

Date: 30 November 2026 · Status: **approved by Ben, 30 November 2026** · Size: a project

**[Ben]** marks what Ben decided. **[Call]** marks Claude's own choices, open to correction.

## Intent

An Android app (two Pixel 9 Pros) for the 8 December exhibition. It shows the dog's data the way the
`Nora_v1` Figma page does, so the owner sees the dog's pattern and empathises with it. **[Ben]**

## Goals

- All seven `Nora_v1` screens, following the Figma's layout, wording and illustrations. **[Ben]**
- The current session reacts to the real harness through the Pi. **[Ben]**
- Everything the backend cannot provide yet comes from sample data in one place. **[Ben]**

## Not in this version

- Accounts. Start is for show. **[Ben]**
- Push notifications, which need a development build and Firebase. Separate task. **[Call]**
- Changes to the backend or the MQTT format. **[Call]**
- Saved data on the phone, editing the profile, and changing notification choices. **[Call]**
- iOS and dark mode. **[Call]**

## What would make it a failure

- Moving the harness does not change the screen.
- A dead harness looks like a calm dog.
- Sample numbers are mistaken for measurements.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A** | **Live plus samples (picked by Ben)** | All screens ready before the 8th and the harness drives the app; samples must be labelled |
| B | Backend first | Everything real, but the UI starts late and overlaps with iselinch's work |
| C | All samples | Fastest, but the harness has no effect |

## Screens and navigation

| Route (`mobile/app/`) | Figma frame | Data |
|---|---|---|
| `index.tsx` | `Start` (10:925) | None. Both buttons replace the route with Home |
| `(tabs)/home.tsx` | `hjem` (10:951) | Last session: the one just ended, otherwise sample. Tip: sample |
| `(tabs)/training.tsx` | `hjem_pause` (33:3) while a session runs, otherwise `historikk` (10:1031) / `historikk_2` (33:117) | Live / sample |
| `(tabs)/profile.tsx` | `Profile` (74:19) | Sample |
| `(tabs)/tips.tsx` | `Nav` (110:17) | Sample notifications |

The tabs match the highlights drawn in the Figma. This replaces the screen list in the `expo-mobile` skill.

- Play starts a session and opens Training.
- During a session there are two buttons side by side, in the same style: pause and stop. **[Ben]**
  - Pause only pauses, and the button becomes play to continue. Paused time is a hole: it counts as neither
    calm nor restless, and "calm for" starts again after it. **[Call]**
  - Stop ends the session, also while paused, and opens Home with it shown as "Last session". **[Call]**
  - Smaller than the Figma's 150 px. **[Ben]** Two 100 px circles with a 32 px gap. **[Call]** Play on Home stays 150 px.
- "Percent %" swaps the graph for the pie, "Session overview" for the timeline, "Graph" returns. **[Call]**
- History: "Today" uses the `historikk` layout; 1w, 4w and 3m use `historikk_2`. **[Call]**
- The bar is fixed at the bottom of every screen except Start; content scrolls above it. **[Call]**
- The fourth tab stays labelled "Tips" and opens Notification, as drawn. **[Call, until Wednesday]**
- Edit and the notification icons are drawn but cannot be pressed. **[Call]**
- Typos get their intended version (see `docs/design-review-notes.md`). **[Ben]**

## Data

Screens only call `mobile/src/api.ts`. Every result carries `source: "live" | "sample"`.

- **Live:** `GET /api/live` (SSE, event `state`, with `history` in the first one) through
  `react-native-sse`, at `EXPO_PUBLIC_API_URL`. Reconnects on its own. The URL is read at startup.
- **Sample:** `mobile/src/sampleData.ts`. Numbers add up: segments are stored, totals are summed from them.
- Each function matches one future endpoint, so moving it to the Pi changes `api.ts` only.

### Current session

The app groups the API's `resting` / `restless` values into time segments, shown as Calm / Restless.
It applies no threshold and classifies nothing. **[Call]** Grouping is a pure function in
`mobile/src/segments.ts`:

- Only readings after the session started count.
- Neighbouring readings with the same state form one segment.
- A gap over 10 s between readings (the backend's offline limit), `unknown`, or a pause leaves a hole.
  Holes count as neither calm nor restless.
- The current calm streak starts where its segment starts. "Settled down HH:MM" shows that time.
  It is a stand-in until the API applies the real settle rule (M, a placeholder).
- Under one minute, durations are shown in seconds, so a 3-minute demo shows something.

While the dog is restless the heading is "Marta has been restless the last N minutes", and the message box
shows the longest calm stretch so far, or is hidden if there is none. The Figma only draws the calm case.
The name comes from the sample profile. **[Call]**

The running session and the last ended one are kept in memory (React context) and are lost when the app
is closed. **[Call]**

The graph is a staircase: calm is flat, restless climbs. Height is restless time so far, and the time axis
fits the session's length.

If the phone sleeps, the stream reconnects and the Pi's 5-minute history fills in. A longer break shows
as a hole.

### Status dot

A 14 px dot with a 2 px white ring, on the lower right edge of the dog picture in the top bar, on every screen
with the top bar. Profile and Notification get the dog picture too. **[Ben: the dot and
its colours. Place approved from the mockup. Call: the exact cases]**

| Colour | When |
|---|---|
| Green | Pi reachable and harness `online` (simulated data and warming up count as connected) |
| Yellow | Connected and a session is recording (`session` in the live state is not null) |
| Red | No URL, Pi unreachable or silent for 10 s or more, or harness `online: false` |

Changed 4 Dec 2026 at Iselin's request: yellow now means "recording a session" instead of "connecting or
simulated". The order is red, then yellow, then green: the first that fits wins. The dot has a spoken label, such as
"Harness disconnected". Choosing the colour is a pure function, `mobile/src/status.ts`, with unit tests.

When the dot is red, the current session's heading says "No data from the harness right now" instead of the
calm streak, because the old heading would no longer be true. **[Call]**

### Sample label

Cards with sample data get a small "Sample data" caption in the existing 12 px text style. **[Call]**

### Sad or happy dog

Session data has `pattern: "usual" | "irregular"`. Irregular shows the sad dog, usual the happy one. **[Ben]**
The app does not decide it. Samples set it, and live sessions are always `usual` until the API returns it. **[Call]**

## Build choices

- Expo SDK 58, TypeScript, expo-router, `react-native-svg` for the graph, pie and bars. **[Call]**
- Routes stay in `mobile/app/` as `CLAUDE.md` says. The current Expo template uses `src/app/`,
  so it is moved. **[Call]**
- Fonts: Inter, and Irish Grover for the Start title. Colours and text sizes in `mobile/src/theme.ts`,
  from the Figma styles. Phone widths other than 390 px stretch; nothing is scaled. **[Call]**
- Illustrations and icons are downloaded from the Figma into `mobile/assets/`.
- Every pressable has a role, a spoken label and at least 44 pt. Text follows the system size.
- Work happens on a branch, `mobile-app`, from the latest `main`. Nothing is committed unless Ben asks. **[Ben]**

## Tests

- `segments.ts` (including pause), `status.ts`, duration text and `api.ts` with the SSE client faked: unit tests first.
- One React Native Testing Library test per screen's main action, with `src/api.ts` mocked.
  Version 14's `render` is async, unlike the example in the `rn-testing` skill.
- By hand: Expo Go on a phone, backend running with `npm run simulate`.

## Known risks

- **Backend on Windows:** `npm start` exits at once (startup check in `app/src/index.js`). iselinch should fix it.
  Until then, from `app/`: `node -e "import('./src/index.js').then(m => m.start())"`.
- **The simulator publishes to the real topic.** Use the local broker while testing so it never mixes with the harness.
- **Stock images:** some Figma images are named AdobeStock. Check the licence before making the repo public.
- **Expo Go must support SDK 58** on the phones. Check on day one; otherwise use a development build.

## Left to the builder

Component split, exact spacing within the Figma's values, and sample values.

## Update after approval: backend part 2 (417a710, 30 November 11:20)

The Pi now has sessions, reports, history and tips. The approved rule stands (samples only where the backend has
nothing), so more becomes live. Where this section differs from the text above, this section wins. **[Call]**

| Part | Source now |
|---|---|
| Play / stop | `POST /api/sessions/start` and `/:id/end`. A session already running on the Pi is picked up, so both phones follow it. Pi unreachable: the session runs in the app only |
| Last session | The session just ended (fine detail), otherwise the Pi's `lastSession` with its per-minute timeline, otherwise sample |
| History | `GET /api/sessions` when the range has ended sessions, otherwise sample |
| Tip on Home | The Pi's `tip` and `tipReason` for a live last session, otherwise the Figma's tip as sample |
| "Settled down" | Shown only when the Pi says so (`settled` / `settleSeconds`). The stand-in is dropped. The time is shown in the report; the live API does not give it |
| Dog, notifications, sad-dog pattern | Still sample |

- **Pause is only in the app.** The Pi keeps counting while paused, so its stored report includes paused time.
  A session that was paused therefore shows the app's own totals and the sample tip on Home. After an app restart the
  Pi's numbers show. History shows the session that just ended with the same detail as Home. Needs a pause endpoint (Wednesday).
- **Per-minute data** has no order within a minute. Each minute is drawn in its true proportions, so the drawing
  agrees with the Pi's totals. Lengths and times of single stretches are left out: the Pi does not store them.
- A failed stop is sent again when the Pi is back; the stopped session is not picked up again meanwhile.
- "The longest stretch today" becomes "this session", which the data can support.

## Found on Android (Expo Go 58.0.6, Pixel 9 Pro emulator, Android 17)

- **Local addresses need a permission.** Android 17 has a local network permission (`ACCESS_LOCAL_NETWORK`). Without it,
  a connection to a local address times out and the dot turns red. The HTTPS tunnel is not a local address. Scanning
  the QR code on the same Wi-Fi, or pointing the app at a laptop or Pi by its local address, needs it allowed for Expo Go.
- **`react-native-sse` does not retry after a network error.** `src/api.ts` does the retrying instead. Keep it that way.
- **Safety net.** Every route exports `ScreenError` as its error screen: a screen that breaks shows "Try again" and the
  other tabs keep working. An answer from the Pi that is not JSON counts as no contact.
