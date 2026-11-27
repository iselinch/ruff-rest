---
name: web-push-pwa
description: Use when working on push notifications, VAPID keys, the service worker, the web app manifest, "Add to Home Screen", or the PWA screens (home, while away, report, history, settings) of the Pi app.
---

# Web Push and the PWA

## Server side (`web-push` package)

- VAPID keys are generated once (`npx web-push generate-vapid-keys`) and kept in `app/.env`
  (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:...`). **Never commit or print them.**
  Agents cannot read `.env` (a hook blocks it); ask a human to set values.
- `GET /api/push/public-key` returns the public key. `POST /api/push/subscribe` stores
  `{ endpoint, keys: { p256dh, auth } }` in the `push_subscriptions` table.
- Send to every stored subscription. If the push service answers **404 or 410**, delete that subscription.
- Alerts: one push when restless longer than K minutes, then a cooldown. Optional "unit offline" push
  during a session (silence is not the same as calm).

## Client side

- Must be a PWA: `manifest.webmanifest` (name, icons 192 + 512, `display: standalone`, `start_url`) and a service worker.
- Service worker: `push` event → `showNotification`; `notificationclick` → focus or open the app.
- Ask for notification permission **only after a user tap** (Settings screen), never on page load.
- Web Push needs **HTTPS** (the tunnel address) or `localhost`. Plain `http://<pi-ip>` will not work.
- **iPhone:** push only works after "Add to Home Screen" (iOS 16.4+). Show that instruction on the Settings screen.

## Screens

1. Home: "Leaving now" button, last tip, device online/offline.
2. While away: live state (SSE from `/api/live`), time since leaving, time since last restless episode, "I'm home".
3. Report: numbers in plain language, calm/restless timeline per minute, the tip, and the line
   "This is a suggestion, not a diagnosis."
4. History: past sessions with duration and settle time.
5. Settings: enable notifications + iOS instruction.

Text describes settling and restlessness only; never emotions.

## Checklist before finishing

- [ ] Tested on `localhost` in Chrome, and on a phone through the tunnel URL
- [ ] A 404/410 subscription gets removed
- [ ] No VAPID private key in code, logs or commits
