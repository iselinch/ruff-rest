---
name: expo-push
description: Use when working on push notifications in the React Native (Expo) app or the Pi backend — expo-notifications, Expo push tokens, expo-server-sdk, notification permissions, development builds with EAS, or push not arriving.
---

# Push notifications with Expo

## How it flows

1. App asks permission (`Notifications.requestPermissionsAsync()`) after the user taps "Enable notifications".
2. App gets an **Expo push token** (`Notifications.getExpoPushTokenAsync({ projectId })`) and
   `POST`s it to `/api/push/subscribe`.
3. Pi stores tokens in `push_subscriptions` (token, platform, created_at). No VAPID keys needed.
4. Pi sends with **`expo-server-sdk`** → Expo's push service → Apple/Google → phone.
5. Remove a token when Expo returns a `DeviceNotRegistered` error in the receipt.

Alerts: one push when restless longer than K minutes, then a cooldown. Optional "unit offline" push
during a session (silence is not the same as calm).

## Expo Go cannot test push (SDK 53+)

- Remote push does **not** work in Expo Go. Local notifications do.
- Build a **development build** once: `npx eas build --profile development --platform android`,
  install the APK on the phone, then keep using `npx expo start` as normal.
- Android: needs a Firebase project and its FCM credentials uploaded to EAS (`eas credentials`).
  `google-services.json` stays out of git; give it to EAS as a file environment variable.
- iOS: real push needs a **paid Apple Developer account**. We target Android only for the prototype
  (demo phones: two Pixel 9 Pros); iPhone support would need that account but no code changes.

## Rules

- Never commit `credentials.json`, `google-services.json`, `.p8`/`.p12` keys or keystores.
- The Expo access token for `expo-server-sdk` (if enabled) lives in `app/.env` only.
- Notification text describes restlessness or the unit being offline, never emotions:
  "Restless for 5 minutes" — not "Your puppy is anxious".

## Checklist before finishing

- [ ] Tested on a real device with a development build (not Expo Go)
- [ ] Token sent to the backend and stored once (no duplicates)
- [ ] `DeviceNotRegistered` tokens get removed
- [ ] Cooldown stops repeated alerts
