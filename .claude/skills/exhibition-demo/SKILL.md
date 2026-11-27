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
4. Everything fails: the **backup video** of a full working session.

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
- [ ] Phone added to home screen, notifications on (iPhone: iOS 16.4+)
- [ ] Batteries charged, spare 9 V battery
- [ ] Re-flowed solder joints checked
