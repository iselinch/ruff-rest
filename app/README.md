# Puppy harness: Pi app (step 1, live view)

Subscribes to the harness unit's MQTT topic, classifies each second as **resting** or **restless**,
and shows it live on a web page. This is the first slice of the Raspberry Pi app in `HANDOFF.md` section 6.
Sessions, SQLite, the report, Web Push and the PWA come next.

## Run it

Needs Node.js 20.12 or newer (Node 22 LTS on the Pi is fine).

```bash
npm install
npm start                 # live page on http://localhost:3000
```

By default it listens to `ntnu-wot-dog/podengo-7k3q/collar/accel` on `broker.hivemq.com`.
Settings go in `.env` (copy `.env.example`). The 60 mg threshold is a **placeholder** until it is tuned from dog recordings.

## Test without the harness

In a second terminal:

```bash
npm run simulate          # fake dog data to HiveMQ: 30 s resting, 15 s restless, repeating
```

The page should flip between *Resting* and *Restless*. Stop the simulator and after 10 s the page says
*Harness offline*. Options: `--pattern rest|restless|alternate`, `--rest 60 --restless 20`.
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

Covers the classifier (|a|, 2 s standard deviation, threshold), message validation, the offline watchdog,
and an end-to-end run: local broker → app → `/api/live`.

## How it works

| File | Job |
|---|---|
| `src/index.js` | Connects to MQTT, validates messages, runs the watchdog, starts the web server |
| `src/message.js` | Checks each payload against the device format; bad ones are logged and ignored |
| `src/classifier.js` | `|a| = √(x²+y²+z²)`, activity = std dev of `|a|` over the last 2 s, restless if > threshold |
| `src/live.js` | Current state, device online/offline (10 s without data), last 5 min of history |
| `src/server.js` | `GET /api/state` (JSON) and `GET /api/live` (Server-Sent Events), serves `public/` |
| `public/` | The live page |
| `scripts/simulate.js` | Publishes fake data in the device format |
| `scripts/local-broker.js` | Small local MQTT broker for offline testing |
