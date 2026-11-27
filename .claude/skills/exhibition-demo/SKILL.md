---
name: exhibition-demo
description: Use when preparing, rehearsing or troubleshooting the 8 December 2026 exhibition demo and oral exam — demo script, network fallback, replaying recorded data, forcing an alert, or the backup video.
---

# Exhibition demo (8 December 2026, Fabrikken Mesaninen)

## Network

- Bring a **phone hotspot on 2.4 GHz** with internet. The ESP32 and the Pi both use it.
- Don't rely on the venue Wi-Fi.

## Fallbacks, in order

1. Live: ESP32 on the harness → HiveMQ → Pi → phone.
2. ESP32 off or broken: replay recorded data with `tools/replay/` (same topic, same format) so the app
   behaves exactly as live.
3. No internet at all: run the app on a laptop on `localhost` with the replay tool.
4. Push not arriving: keep the app open on screen; the live view shows the alert in the app
   from the Pi's live data (works even in Expo Go).
5. Everything fails: the **backup video** of a full working session.

Demo phones: the two Pixel 9 Pros. One runs the demo, the other is the backup, both with the development build.

## Demo script (about 3 minutes)

1. Problem: new owners training a puppy to be home alone; what we measure (settling, restlessness) and what we don't (emotions).
2. Tap "Leaving now" on the phone.
3. Shake the unit → live state turns restless. Put it down → resting.
4. Force the alert: set `ALERT_RESTLESS_MIN=1` before the demo, keep it restless → push arrives on the phone.
5. Tap "I'm home" → report + next-step tip, history.
6. Limitations: public broker, placeholder thresholds and where the values came from.

## Checklist the day before

- [ ] Replay tool tested with a real recording
- [ ] Backup video on two devices
- [ ] Development build installed on **both Pixel 9 Pros**, notifications allowed, one test push received
- [ ] App points at the tunnel's HTTPS address (`EXPO_PUBLIC_API_URL`)
- [ ] Batteries charged, spare 9 V battery
- [ ] Re-flowed solder joints checked
