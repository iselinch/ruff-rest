# Pi API: what the phone app talks to

The React Native app in `mobile/` gets everything from the Node.js app on the Raspberry Pi through this
API. The app only shows what the API returns: it never works out resting/restless, settling or tips itself.

Change this file first, and tell the group, before changing an endpoint or a field.

**Status** column: ✅ already works in the Pi backend (`app/`), 🔨 still to build.

## Basics

| | |
|---|---|
| Base URL | `EXPO_PUBLIC_API_URL` from `mobile/.env`, e.g. `https://your-tunnel.example.com`. All paths start with `/api` |
| Format | JSON in and out (`Content-Type: application/json`) |
| Times | Milliseconds since 1970, UTC (`Date.now()` style). Format them on the phone in local time |
| Durations | Whole seconds, in fields ending in `Seconds` (`plannedMinutes` is the one field in minutes) |
| Activity | Milli-g (mg), one decimal |
| Login | None in the prototype (see [Limitations](#limitations)) |

Put every call in `mobile/src/api.ts`, so screens never build URLs themselves.

## Endpoints

| Method and path | Status | Used by | Purpose |
|---|---|---|---|
| `GET /api/health` | ✅ | Home, Settings | Is the Pi reachable? |
| `GET /api/state` | ✅ | Home, While away (fallback) | Current snapshot + last 5 min of activity |
| `GET /api/live` | ✅ | While away, Home | Server-Sent Events: a new snapshot on every change (about once a second) |
| `POST /api/sessions/start` | ✅ | Home ("Leaving now") | Start a training session |
| `POST /api/sessions/:id/end` | ✅ | While away ("I'm home") | End it; returns the report and tip |
| `GET /api/sessions` | ✅ | History, Past sessions | Past sessions, newest first, 10 at a time with `limit` and `before` |
| `GET /api/sessions/:id` | ✅ | Report | One session with its per-minute timeline and the personal bests it set |
| `GET /api/milestones` | ✅ | Breakthroughs, Home | Personal bests and every time one was set |
| `GET /api/rules` | ✅ | Report (small print), exam demo | The current placeholder thresholds |
| `POST /api/push/subscribe` | ✅ | Settings | Store this phone's Expo push token |
| `DELETE /api/push/subscribe` | ✅ | Settings | Remove it (notifications turned off) |
| `GET /api/profile` | ✅ | Profile, Home, Training | The dog's profile (name used in messages) |
| `PUT /api/profile` | ✅ | Profile ("Edit") | Save the dog's profile |
| `GET /api/profile/photo` | ✅ | Profile | The dog's photo |
| `PUT /api/profile/photo` | ✅ | Profile ("Edit") | Save the dog's photo |

---

### `GET /api/health` ✅

```json
{ "ok": true, "time": 1795443706183 }
```

### `GET /api/state` ✅

Returns a **Snapshot** (below) plus `history`: one point per second for the last 5 minutes, oldest first,
for a small activity chart.

```json
{
  "online": true,
  "device": "collar-1",
  "source": "esp32",
  "lastMessageAt": 1795443706183,
  "state": "resting",
  "activity": 3.4,
  "warmingUp": false,
  "deviceTime": 1795443705900,
  "thresholdMg": 60,
  "messages": 5321,
  "rejected": 0,
  "session": null,
  "lastSession": { "id": 11, "endedAt": 1795440000000, "tip": "longer", "tipReason": "…", "...": "same fields as a Session" },
  "history": [
    { "t": 1795443406183, "activity": 2.1, "state": "resting" },
    { "t": 1795443407183, "activity": 75.3, "state": "restless" }
  ]
}
```

### Snapshot fields

| Field | Type | Meaning |
|---|---|---|
| `online` | boolean | `false` when the harness has sent nothing for 10 s. Show "Harness offline" |
| `state` | `"resting"` \| `"restless"` \| `"unknown"` | Current state. `"unknown"` while offline or before the first message |
| `activity` | number \| null | Activity in mg (std dev of total acceleration over 2 s) |
| `warmingUp` | boolean | `true` for the first 2 s after (re)connecting; the state is not reliable yet |
| `lastMessageAt` | ms \| null | When the Pi last heard from the harness |
| `session` | LiveSession \| null | The running session, or `null` when the owner is home |
| `lastSession` | Session \| null | The most recent ended session, for "last tip" on Home |
| `device`, `source`, `deviceTime`, `thresholdMg`, `messages`, `rejected` | | Debug info. Fine to ignore in the app |

### LiveSession (`snapshot.session`)

What the While away screen shows.

```json
{
  "id": 12,
  "plannedMinutes": 20,
  "startedAt": 1795443000000,
  "elapsedSeconds": 706,
  "settled": true,
  "restlessEpisodes": 2,
  "lastRestlessAt": 1795443300000,
  "restlessRunSeconds": 0,
  "alerts": 0
}
```

| Field | Meaning |
|---|---|
| `plannedMinutes` | What the owner planned, or `null` |
| `elapsedSeconds` | Time since "Leaving now". The app may also count up locally between updates from `startedAt` |
| `settled` | `true` once the puppy has had one calm stretch of at least M minutes (placeholder: 2). Movement shorter than 15 s does not break a calm stretch |
| `restlessEpisodes` | Restless spells of at least N seconds in a row (placeholder: 30 s) |
| `lastRestlessAt` | When the last restless spell was seen, or `null` |
| `restlessRunSeconds` | How long the current restless stretch has lasted, `0` if not restless now |
| `alerts` | Alerts sent so far this session |

### `GET /api/live` ✅ (Server-Sent Events)

React Native has no built-in `EventSource`. Use `react-native-sse` (`npx expo install react-native-sse`),
which has the same API.

- Event name `state`, data = a Snapshot as JSON. The **first** event also has `history`.
- A comment line `: ping` every 15 s keeps the tunnel open. Ignore it.
- Updates come about once a second while the harness sends data, and whenever a session starts or ends.
- If the connection drops, reconnect after a few seconds. Close it when the screen is left or the app goes
  to the background, and fetch `GET /api/state` when it comes back.

```ts
import EventSource from 'react-native-sse';
const es = new EventSource<'state'>(`${API_URL}/api/live`);
es.addEventListener('state', (e) => setSnapshot(JSON.parse(e.data!)));
// cleanup: es.removeAllEventListeners(); es.close();
```

If SSE gives trouble on a phone, polling `GET /api/state` every 2 s is an acceptable fallback.

### `POST /api/sessions/start` ✅

Body (optional): `{ "plannedMinutes": 20 }`, a whole number from 1 to 1440.

`201 Created` with the new **Session** (all report fields `null` until it ends):

```json
{
  "id": 12, "startedAt": 1795443000000, "endedAt": null, "plannedMinutes": 20, "durationSeconds": null,
  "settleSeconds": null, "restlessEpisodes": null, "restlessSeconds": null, "longestCalmSeconds": null,
  "offlineSeconds": null, "alertSentAt": null, "alertCount": null, "tip": null, "tipReason": null
}
```

Errors: `409 SESSION_ALREADY_RUNNING` (body includes `sessionId`, so the app can jump to While away),
`400 INVALID_PLANNED_MINUTES`.

Only one session can run at a time. If the Pi restarts during a session, the session carries on.

### `POST /api/sessions/:id/end` ✅

No body. `200` with the finished **Report** (a Session with every field filled, plus `timeline`), see below.

Errors: `404 SESSION_NOT_FOUND`, `409 SESSION_ALREADY_ENDED`.

### `GET /api/sessions` ✅

`200` with an array of **Session**, newest first. A running session is included with `endedAt: null`.
Every session stays stored on the Pi; these query values only choose which ones come back:

| Query | Meaning |
|---|---|
| `limit` | How many, 1 to 100. Default 100. The app's Past sessions screen asks for 10 |
| `before` | Only sessions that started before this time (ms). Send the `startedAt` of the last one you have to get the next page |

`GET /api/sessions?limit=10` gives the 10 newest; `GET /api/sessions?limit=10&before=1795438800000` the 10 before
those. Fewer than `limit` back means there are no more. Errors: `400 INVALID_LIMIT`, `400 INVALID_BEFORE`.

### `GET /api/sessions/:id` ✅

`200` with a **Report**. Error: `404 SESSION_NOT_FOUND`.

```json
{
  "id": 11,
  "startedAt": 1795438800000,
  "endedAt": 1795440000000,
  "active": false,
  "plannedMinutes": 20,
  "durationSeconds": 1200,
  "settleSeconds": 140,
  "restlessEpisodes": 2,
  "restlessSeconds": 65,
  "longestCalmSeconds": 840,
  "offlineSeconds": 12,
  "alertSentAt": null,
  "alertCount": 0,
  "tip": "longer",
  "tipReason": "The puppy settled quickly and stayed mostly calm, so you could try a little longer next time.",
  "timeline": [
    { "minuteStart": 1795438800000, "meanActivity": 48.2, "restlessSeconds": 25, "dataSeconds": 60 },
    { "minuteStart": 1795438860000, "meanActivity": 3.1, "restlessSeconds": 0, "dataSeconds": 60 }
  ],
  "newBests": [
    { "kind": "homeAlone", "seconds": 1200, "previousSeconds": 900, "sessionId": 11, "at": 1795440000000 }
  ]
}
```

| Field | Meaning |
|---|---|
| `active` | `true` while the session is still running (only on this endpoint) |
| `durationSeconds` | From "Leaving now" to "I'm home" |
| `settleSeconds` | Time until the first calm stretch of M minutes began. `null` = did not settle |
| `restlessEpisodes`, `restlessSeconds` | Restless spells and total restless time |
| `longestCalmSeconds` | Longest unbroken calm stretch |
| `offlineSeconds` | Time with no data from the harness. Show it: silence is not the same as calm |
| `alertCount`, `alertSentAt` | Alerts sent, and when the first one was sent (`null` if none) |
| `tip` | `"longer"` \| `"same"` \| `"shorter"` \| `"unknown"` (too little data for a suggestion) |
| `tipReason` | One sentence to show under the tip, exactly as returned |
| `newBests` | The personal bests this session set or beat, as **Milestone** entries (see `GET /api/milestones`). `[]` while running or when it beat none |
| `timeline` | One entry per minute, oldest first, for the calm/restless timeline. `restlessSeconds / dataSeconds` is the share of that minute spent restless. A minute with no data is missing |

Always show "This is a suggestion, not a diagnosis." near the tip. The owner decides.

### `GET /api/milestones` ✅

Personal bests for the Breakthroughs screen, worked out from every ended session (nothing extra is stored,
so they always match the sessions). Sessions shorter than `MILESTONE_MIN_SESSION_SECONDS` (default 60,
a placeholder) never count. A tie is not a new best.

```json
{
  "bests": {
    "homeAlone": { "seconds": 1200, "sessionId": 11, "at": 1795440000000 },
    "longestRest": { "seconds": 840, "sessionId": 11, "at": 1795440000000 },
    "fastestSettle": null
  },
  "updates": [
    { "kind": "homeAlone", "seconds": 1200, "previousSeconds": 900, "sessionId": 11, "at": 1795440000000 },
    { "kind": "longestRest", "seconds": 840, "previousSeconds": null, "sessionId": 11, "at": 1795440000000 },
    { "kind": "homeAlone", "seconds": 900, "previousSeconds": null, "sessionId": 9, "at": 1795350000000 }
  ]
}
```

| Kind | Best is | From |
|---|---|---|
| `homeAlone` | Longest session (owner away) | `durationSeconds` |
| `longestRest` | Longest unbroken calm stretch in one session | `longestCalmSeconds` |
| `fastestSettle` | Shortest time to settle; only sessions that settled | `settleSeconds` |

`bests.<kind>` is `null` until a session sets it. `updates` lists every time a best was set or beaten, newest
first (within one session in the order above); `previousSeconds` is `null` the first time.

### `GET /api/rules` ✅

The current thresholds. **All are placeholders** until they have a source.

```json
{
  "episodeMinSeconds": 30, "settleCalmSeconds": 120, "calmBreakSeconds": 15, "alertAfterSeconds": 300, "alertCooldownSeconds": 600,
  "longerMaxSettleSeconds": 300, "longerMaxRestlessShare": 0.1, "shorterMinRestlessShare": 0.5, "minDataShare": 0.5
}
```

### `POST /api/push/subscribe` ✅

Called after the owner taps "Enable notifications" and the app has an Expo push token
(see the expo-push skill).

```json
{ "token": "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]", "platform": "android" }
```

`201` the first time, `200` if the token was already stored (never stored twice):
`{ "token": "ExponentPushToken[…]", "createdAt": 1795443706183 }`.
Error: `400 INVALID_PUSH_TOKEN` if it is not an Expo push token. `platform` is `"android"` or `"ios"` and may be
left out; anything else gives `400 INVALID_PLATFORM`.

### `DELETE /api/push/subscribe` ✅

Body `{ "token": "ExponentPushToken[…]" }`. `204 No Content`, also if the token was not stored.

### `GET /api/profile` ✅

The dog's profile as the owner last saved it. One dog per Pi, so there is one profile.

```json
{ "name": "Marta", "fullName": "Marta Fure", "birthday": "2026-02-13", "breed": "Golden Retriever",
  "motto": "I am my owners 1 dog", "updatedAt": 1796378400000, "photoUpdatedAt": null }
```

`404 PROFILE_NOT_SET` before the first save: the app shows its sample dog until then.
`name` is the short name used in sentences ("Marta was calm"). `birthday` is `YYYY-MM-DD` or `null`;
the other fields are text and may be `""`.

### `PUT /api/profile` ✅

Body: the same fields without `updatedAt`. Only `name` is required; a missing field is saved as `""`
(`birthday` as `null`). Text is trimmed. Limits: `name` 30, `fullName` 60, `breed` 40, `motto` 120
characters. The birthday must be a real date that is not in the future.
Returns `200` with the profile as stored (as `GET`). A wrong value gives `400 INVALID_PROFILE` with
`field` naming it, e.g. `{ "error": "name is required", "code": "INVALID_PROFILE", "field": "name" }`.

`photoUpdatedAt` is when the photo was last saved, or `null` without a photo. Put it in the photo's address
(`/api/profile/photo?v=<photoUpdatedAt>`) so the phone never shows an old copy.

### `GET /api/profile/photo` ✅

The photo itself, `image/jpeg` or `image/png`. `404 PHOTO_NOT_SET` before one is saved.

### `PUT /api/profile/photo` ✅

Body `{ "type": "image/jpeg", "data": "<base64>" }` (`image/png` also works), at most 8 MB of image.
`204 No Content` when saved. `400 INVALID_PHOTO` when it is not a JPEG or PNG, `413 INVALID_PHOTO` when it is
too big. The app saves the details first, then the photo.

## Push notifications the Pi sends ✅

Sent through `expo-server-sdk` to every stored token. The `data` part tells the app where to go when the
notification is tapped.

| When | Title | Body | `data` |
|---|---|---|---|
| Restless for K minutes in a row (placeholder 5), then a 10 min cooldown | Restless for 5 minutes | Tap to see the live view. | `{ "type": "restless_alert", "sessionId": 12 }` |
| No data from the harness for 1 minute during a session (`OFFLINE_ALERT_SECONDS`), once per silence | Harness offline | No data from the harness for 1 minute. | `{ "type": "device_offline", "sessionId": 12 }` |

The title follows K: with a shorter K for a demo it reads e.g. "Restless for 20 seconds".
If a phone uninstalls the app or turns notifications off, Expo reports it and the Pi removes that token.
Push does not work in Expo Go: test it with a development build (see the expo-push skill).

Tapping either one opens While away for that session (or its Report if it has ended).
Notification text describes restlessness or the harness, never feelings.

## Errors

Every error has the same shape, with a fixed `code` the app can check and a `message` for logs:

```json
{ "error": "A session is already running", "code": "SESSION_ALREADY_RUNNING", "sessionId": 12 }
```

| Status | `code` | When |
|---|---|---|
| 400 | `INVALID_PLANNED_MINUTES` | `plannedMinutes` is not a whole number from 1 to 1440 |
| 400 | `INVALID_PUSH_TOKEN` | Token missing or not an Expo push token |
| 400 | `INVALID_PLATFORM` | `platform` is not `"android"` or `"ios"` |
| 400 | `INVALID_PHOTO` | Not a JPEG or PNG, or too big (413) |
| 400 | `INVALID_PROFILE` | A profile field is missing, too long or not a date. Includes `field` |
| 400 | `INVALID_JSON` | The body is not valid JSON |
| 404 | `SESSION_NOT_FOUND` | No session with that id |
| 404 | `PHOTO_NOT_SET` | `GET /api/profile/photo` before a photo was saved |
| 404 | `PROFILE_NOT_SET` | `GET /api/profile` before a profile was saved |
| 404 | `NOT_FOUND` | Unknown path |
| 409 | `SESSION_ALREADY_RUNNING` | "Leaving now" while a session runs. Includes `sessionId` |
| 409 | `SESSION_ALREADY_ENDED` | "I'm home" on a session that has ended |
| 500 | `SERVER_ERROR` | Bug on the Pi. Show "Something went wrong, try again" |

Show `message` only in logs. The app writes its own friendly text per `code`.
A network error (no response at all) means the Pi or the tunnel is down: show "Can't reach the harness hub".

## TypeScript types for `mobile/src/api.ts`

```ts
export type LiveStateName = 'resting' | 'restless' | 'unknown';
export type Tip = 'longer' | 'same' | 'shorter' | 'unknown';

export interface HistoryPoint { t: number; activity: number; state: Exclude<LiveStateName, 'unknown'>; }

export interface LiveSession {
  id: number; plannedMinutes: number | null; startedAt: number; elapsedSeconds: number;
  settled: boolean; restlessEpisodes: number; lastRestlessAt: number | null;
  restlessRunSeconds: number; alerts: number;
}

export interface Session {
  id: number; startedAt: number; endedAt: number | null; plannedMinutes: number | null;
  durationSeconds: number | null; settleSeconds: number | null; restlessEpisodes: number | null;
  restlessSeconds: number | null; longestCalmSeconds: number | null; offlineSeconds: number | null;
  alertSentAt: number | null; alertCount: number | null; tip: Tip | null; tipReason: string | null;
}

export interface MinuteSummary { minuteStart: number; meanActivity: number; restlessSeconds: number; dataSeconds: number; }
export type MilestoneKind = 'homeAlone' | 'longestRest' | 'fastestSettle';
export interface Best { seconds: number; sessionId: number; at: number; }
export interface Milestone extends Best { kind: MilestoneKind; previousSeconds: number | null; }
export interface Milestones { bests: Record<MilestoneKind, Best | null>; updates: Milestone[]; }
export interface Report extends Session { active: boolean; timeline: MinuteSummary[]; newBests: Milestone[]; }

export interface Snapshot {
  online: boolean; state: LiveStateName; activity: number | null; warmingUp: boolean;
  lastMessageAt: number | null; session: LiveSession | null; lastSession: Session | null;
  device: string | null; source: string | null; deviceTime: number | null;
  thresholdMg: number; messages: number; rejected: number;
  history?: HistoryPoint[]; // only from GET /api/state and the first SSE event
}

export interface Profile {
  name: string; fullName: string; birthday: string | null; breed: string; motto: string; updatedAt: number;
  photoUpdatedAt: number | null;
}

export interface ApiError { error: string; code: string; sessionId?: number; field?: string; }

export type PushData =
  | { type: 'restless_alert'; sessionId: number }
  | { type: 'device_offline'; sessionId: number };
```

## Working on the app before the Pi is ready

Use the example responses above as mock data in `mobile/src/api.ts` (or a `mocks/` folder), so screens can
be built and tested without the Pi. Switch to the real API by setting `EXPO_PUBLIC_API_URL`.

## Limitations

- No login: anyone who knows the tunnel address can read the state and start or end sessions. Fine for a
  prototype with one dog and no personal data; a real product needs accounts. `EXPO_PUBLIC_*` values are
  readable by anyone with the app, so a shared secret there would not help.
- One harness and one owner: no `device` or user parameter on any endpoint.
- Thresholds and tip rules are placeholders until they have a cited source.
