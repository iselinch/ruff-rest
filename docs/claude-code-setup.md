# Claude Code setup: what each file does

This repo is set up so every group member's Claude Code loads the same instructions, skills, hooks,
agents and plugins. This page explains each shared file. Some files start with a dot, so Windows
Explorer may hide them: turn on View → Show → Hidden items to see them.

Claude Code reads its shared setup **only from `.claude/`** (plus `CLAUDE.md` at the root). Don't put
skills, agents, hooks or `settings.json` anywhere else.

| File | What it does | Why we need it |
|---|---|---|
| `.gitignore` | Tells git which files never to commit: `.env`, `arduino_secrets.h`, personal Claude files, `node_modules`, databases, zips, Expo build output, app signing and Firebase files | The repo is public. This is the main thing that stops the Wi-Fi password, push keys and signing keys from leaking. |
| `.gitattributes` | Stores text files with LF line endings | We code on Windows and run on the Pi (Linux). Without it, diffs fill up with line-ending changes, and shell scripts can break on the Pi. |
| `.editorconfig` | Same indentation and line endings in every editor | Everyone's editor formats the same way without setup. |
| `.prettierrc` | Prettier formatting settings | The format hook and `npm run lint` use it. Everyone's code, and every agent's, looks the same. |
| `CLAUDE.md` | Instructions Claude Code reads at the start of every session | Every teammate's agent knows the project, the commands and the rules: fixed MQTT format, no secrets, React Native is not the web, cross-platform backend code, no emotion claims. |
| `.claude/settings.json` | Shared Claude Code settings: allowed commands (npm, `npx expo`, git), blocked files and commands (secrets, signing keys, app store upload), hooks, plugins | Everyone's agents get the same permissions and hooks, and are offered the same plugins (superpowers) when they open the repo. |
| `.claude/hooks/protect-secrets.mjs` | Runs before every Read/Edit/Write/Bash/Grep call and blocks anything touching `.env`, `arduino_secrets.h`, `google-services.json`, `credentials.json` or signing/push keys | A second lock next to the `deny` rules. It also catches shell commands like `cat app/.env`. |
| `.claude/hooks/format-on-edit.mjs` | Runs Prettier on every file Claude edits, including `.tsx` | Consistent formatting without anyone remembering to run it. Does nothing until Prettier is installed in `app/` and `mobile/`. |
| `.claude/skills/mqtt-contract/` | Loads when an agent touches MQTT code | The message format can't drift between firmware, Pi app and tools. |
| `.claude/skills/classifier-tuning/` | Loads when changing thresholds or the classifier | Keeps all thresholds in one place, marked as placeholders until they have a source. |
| `.claude/skills/expo-mobile/` | Loads when building the React Native app in `mobile/` | A web-to-React-Native cheat sheet (`View`/`Text`/`Pressable`, styles, navigation), the screens, and how to reach the Pi from a phone. Keeps agents from writing web code by habit. |
| `.claude/skills/expo-push/` | Loads for push notifications (app or Pi) | Expo push tokens, `expo-server-sdk`, why Expo Go can't test push, the development build, Firebase. |
| `.claude/skills/rn-testing/` | Loads when writing tests for the app | Jest + React Native Testing Library setup, an example screen test, a Maestro flow for the demo. |
| `.claude/skills/pi-deploy/` | Loads when deploying to the Pi | systemd unit, tunnel, logs, the end-to-end test. |
| `.claude/skills/firmware-esp32/` | Loads when editing the Arduino sketch | Wiring, LED codes, diagnostics, solder warning, battery safety. |
| `.claude/skills/exhibition-demo/` | Loads when preparing the 8 December demo | Network fallbacks, demo script, day-before checklist. |
| `.claude/agents/welfare-copy-reviewer.md` | A read-only reviewer agent for UI text, push messages and poster copy | Flags any text that claims the dog is stressed or anxious, matching the lecturer's feedback. |
| `.claude/agents/contract-checker.md` | A read-only agent that checks all MQTT code against the contract | Run it before merging anything that touches MQTT. |
| `docs/mqtt-contract.md` | The fixed MQTT message format, on its own | The single source of truth that the skill and the checker agent point to. |
| `docs/decisions/README.md` | Template for short decision records | Quick material for the oral exam ("why did we pick X?"). |
| `app/.env.example` | Every setting the Pi backend needs, with empty secrets and placeholder thresholds | Each person copies it to `app/.env` and fills it in. The real `.env` is never committed. |
| `mobile/.env.example` | The one setting the phone app needs: the Pi's HTTPS address | `EXPO_PUBLIC_*` values are bundled into the app, so only public values go here. |

## Still to add

- `LICENSE`: MIT, with your names (GitHub: Add file → Create new file → name it `LICENSE` → choose a license template).
- `README.md`: GitHub's public front page. Write it once the app runs; include a Limitations section
  (public broker, placeholder thresholds).
- `app/package.json`: created by `npm init` when the backend is scaffolded. Add `prettier` as a devDependency.
- The Expo app: run `npx create-expo-app@latest mobile` from the repo root. `mobile/` already holds
  `.env.example`; if the command complains that the folder isn't empty, move that file out first and back
  afterwards. Add `prettier` there too.
- The project code itself: move `spike/` into `firmware/`, `tools/` and `archive/`, and `HANDOFF.md` into `docs/`
  (see the plan doc, section 2). **Never copy `spike/esp32-collar/arduino_secrets.h`.**

## Check it works (after cloning)

1. Create your own `app/.env`, `mobile/.env` and `arduino_secrets.h` from the example files.
   `git status` must not list any of them, or any `.zip`, `google-services.json` or `.apk`.
2. Open the repo in Claude Code, trust the folder, accept the superpowers plugin prompt.
3. `/plugin` shows superpowers. (If the plugin isn't found, fix the name in `.claude/settings.json`.)
4. Ask Claude to "read app/.env": it must be refused.
5. `/agents` lists the two agents. Ask "how does the MQTT message look?" and the mqtt-contract skill should load.
