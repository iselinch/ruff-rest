# WOT dog: home-alone training support for puppies (IDG3006)

Harness unit (Nano ESP32 + MMA8451) → MQTT (HiveMQ) → one Node.js app on a Raspberry Pi (API, SQLite,
classifier, push sender) → **React Native (Expo) app** on the owner's phone: live state, report + tip, push alerts.
Background: docs/HANDOFF.md. Exhibition and oral exam: 8 December 2026.

## Layout
- app/       Pi backend (Node LTS, express, mqtt, better-sqlite3, expo-server-sdk, SSE). API only, no frontend.
- mobile/    Expo app (React Native, TypeScript, expo-router). Screens in mobile/app/, shared code in mobile/src/.
- firmware/  Arduino sketch. Secrets in arduino_secrets.h (gitignored).
- tools/     test page (simulated data), replay tool.
- docs/      HANDOFF.md, mqtt-contract.md, api.md (Pi API for the app), claude-code-setup.md (what each Claude file does), decisions/.
- archive/   old micro:bit spike. Reference only — do not modify.

## Commands
- Backend (from app/): `npm install` · `npm run dev` · `npm test` · `npm run lint`
- Mobile (from mobile/): `npx expo start` (scan the QR with Expo Go) · `npm test` · `npm run lint`
  · `npx expo install <pkg>` to add native packages (never plain `npm install` for those)
- Push testing needs a development build: `npx eas build --profile development --platform android`
- Simulated data: open tools/test-page/index.html → "Use simulated data" → "Connect & publish".

## Rules
- The MQTT message format in docs/mqtt-contract.md is fixed. Never change it without the whole group.
- Never read, print or commit `.env`, `arduino_secrets.h`, `credentials.json`, keystores or push keys.
- `EXPO_PUBLIC_*` variables are bundled into the app and readable by anyone: only put public values there
  (the API URL), never a secret.
- React Native is not the web: use `View`/`Text`/`Pressable`, not `div`/`span`/`button`; all text inside `<Text>`;
  styles with `StyleSheet.create`, no CSS files. See the expo-mobile skill.
- Backend code must run on Windows laptops and on Raspberry Pi OS: Node scripts, not bash- or PowerShell-only.
- Thresholds (60 mg activity, N/M/K) and tip rules are placeholders, kept in one backend config file with a
  comment naming their source. The app only displays what the API returns; it never computes states itself.
- UI text reports *settling and restlessness*. Never claim the dog is stressed, anxious or sad.
  Every tip is a suggestion the owner decides on.
- Tests: classifier and session logic are pure functions (backend, Jest/node:test). Screens are tested with
  React Native Testing Library by what the user sees (text, roles), not by implementation details.
- Small PRs into main; main must always run.
