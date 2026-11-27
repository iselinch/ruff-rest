# WOT dog: home-alone training support for puppies (IDG3006)

Harness unit (Nano ESP32 + MMA8451) → MQTT (HiveMQ) → one Node.js app on a Raspberry Pi
→ PWA on the owner's phone: live state, report + tip, Web Push alerts.
Background: docs/HANDOFF.md. Exhibition and oral exam: 8 December 2026.

## Layout
- app/       Pi app (Node LTS, express, mqtt, better-sqlite3, web-push, SSE). PWA in app/public.
- firmware/  Arduino sketch. Secrets in arduino_secrets.h (gitignored).
- tools/     test page (simulated data), replay tool.
- docs/      HANDOFF.md, mqtt-contract.md, decisions/ (short ADRs).
- archive/   old micro:bit spike. Reference only — do not modify.

## Commands (run from app/)
- `npm install` · `npm run dev` · `npm test` · `npm run lint`
- Simulated data: open tools/test-page/index.html → "Use simulated data" → "Connect & publish".

## Rules
- The MQTT message format in docs/mqtt-contract.md is fixed. Never change it without the whole group.
- Never read, print or commit `.env` or `arduino_secrets.h`. Use the `.example` files.
- Code must run on Windows laptops and on Raspberry Pi OS (64-bit): write Node scripts,
  not bash-only or PowerShell-only scripts.
- Thresholds (60 mg activity, N/M/K seconds/minutes) and tip rules are placeholders. Keep them in one
  config file with a comment naming their source. Never hard-code them elsewhere.
- UI text reports *settling and restlessness*. Never claim the dog is stressed, anxious or sad.
  Every tip is a suggestion the owner decides on.
- Classifier and session logic are pure functions with tests (no MQTT or network in tests).
- Small PRs into main; main must always run.
