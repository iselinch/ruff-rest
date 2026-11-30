# Puppy harness: Pi app (step 2, sessions and reports)

Subscribes to the harness unit's MQTT topic, classifies each second as **resting** or **restless**,
and runs home-alone training sessions: **Leaving now** → live view while away → **I'm home** → report and
next-step tip, with history. Everything is stored in SQLite (`data/puppy.db`).
Sends Expo push notifications to the phone app (restless alert, harness offline). The full API is in
[`docs/api.md`](../docs/api.md). The Pi service/tunnel comes next (HANDOFF 6.4).

## Run it

Needs Node.js **22.13 or newer** (`node -v`), because it uses Node's built-in SQLite, so nothing has to compile on the Pi.

```bash
npm install
npm start                 # live page on http://localhost:3000
```

Open the page, press **Leaving now**, and later **I'm home** to get the report.

By default it listens to `ntnu-wot-dog/podengo-7k3q/collar/accel` on `broker.hivemq.com`.
Settings go in `.env` (copy `.env.example`). The 60 mg threshold is a **placeholder** until it is tuned from dog recordings.

## Test without the harness

In a second terminal:

```bash
npm run simulate          # fake dog data to HiveMQ: 30 s resting, 15 s restless, repeating
```

The page should flip between *Resting* and *Restless*. Stop the simulator and after 10 s the page says
*Harness offline*. Options: `--pattern rest|restless|alternate|settle`, `--rest 60 --restless 20`.
`--pattern settle --restless 60` is restless for 60 s and then calm for good, which gives a "settled" report.

To see the alert and the settle time quickly, shorten the rules when you start the app (fish shell):

```fish
env SETTLE_CALM_SECONDS=30 ALERT_AFTER_SECONDS=20 npm start
```

## Session rules (all placeholders)

| Setting | Default | Meaning |
|---|---|---|
| `EPISODE_MIN_SECONDS` (N) | 10 | Restless this long in a row counts as one restless spell |
| `SETTLE_CALM_SECONDS` (M) | 180 | Time to settle = from leaving until the first calm stretch this long |
| `ALERT_AFTER_SECONDS` (K) | 300 | Restless this long in a row sends a push to every registered phone |
| `ALERT_COOLDOWN_SECONDS` | 600 | No second alert within this time |
| `OFFLINE_ALERT_SECONDS` | 60 | No data this long during a session sends a "Harness offline" push (once per silence) |

Tip: too little data (harness offline more than half the time) → no suggestion. Alert fired, restless at least
50% of the time, or never settled → **shorter**. Settled within 5 min and restless at most 10% → **longer**.
Anything else → **same**. These numbers must come from a cited source before the exhibition.

Silence is not calm: when the harness is offline, the current calm or restless stretch ends, and the report shows
the time without data. If the app restarts during a session, it carries on with the same session.
Turn the simulator off when the real harness is on, because both publish to the same topic.

### Without internet (also the exhibition fallback)

```bash
npm run broker                                          # local MQTT broker on port 1883
MQTT_URL=mqtt://localhost:1883 npm start
npm run simulate -- --broker mqtt://localhost:1883
```

## Automated tests

```bash
npm test
```

Covers the classifier, message validation, the offline watchdog, the session rules (episodes, settling,
alert and cooldown, gaps, tips, per-minute summaries), SQLite storage and resume after restart, push (text,
tokens stored once, unregistered tokens removed, offline push timing) with a fake Expo client, and an
end-to-end run: local broker → app → `/api/live` → register a phone, start a session, alert push, end it.

## How it works

| File | Job |
|---|---|
| `src/index.js` | Connects to MQTT, validates messages, runs the watchdog, starts the web server |
| `src/message.js` | Checks each payload against the device format; bad ones are logged and ignored |
| `src/classifier.js` | `|a| = √(x²+y²+z²)`, activity = std dev of `|a|` over the last 2 s, restless if > threshold |
| `src/live.js` | Current state, device online/offline (10 s without data), last 5 min of history |
| `src/session.js` | Session rules: restless spells, time to settle, alert, report, next-step tip |
| `src/sessions.js` | Starts and ends sessions, feeds them data, resumes after a restart |
| `src/db.js` | SQLite tables `sessions`, `minute_summaries` and `push_subscriptions` |
| `src/push.js` | Push text, sending through Expo, removing tokens Expo no longer knows |
| `src/server.js` | The API below, and serves `public/` |
| `public/` | The app: Home, While away, Report, History |

## API

| Method and path | Purpose |
|---|---|
| `POST /api/sessions/start` | Owner leaves. Body `{ "plannedMinutes": 20 }` is optional. Returns the session |
| `POST /api/sessions/:id/end` | Owner is home. Returns the report and tip |
| `GET /api/sessions` | Past sessions, newest first |
| `GET /api/sessions/:id` | One report with its per-minute timeline |
| `GET /api/live` | Server-Sent Events: state, activity, device online, running session, every second |
| `GET /api/state` | The same snapshot as JSON |
| `GET /api/health` | `{ ok, time }`: is the Pi reachable? |
| `POST /api/push/subscribe` | Store the phone's Expo push token. Body `{ "token": "ExponentPushToken[…]", "platform": "android" }` |
| `DELETE /api/push/subscribe` | Remove it. Body `{ "token": "…" }` |

When `API_KEY` is set in `.env`, every `/api` path except `/api/health` needs that key (header `X-Api-Key`).
The web page asks for it once and remembers it in that browser. Leave it empty for local testing.

Details, examples and error codes: [`docs/api.md`](../docs/api.md).

| Script | Job |
|---|---|
| `scripts/simulate.js` | Publishes fake data in the device format |
| `scripts/local-broker.js` | Small local MQTT broker for offline testing |
