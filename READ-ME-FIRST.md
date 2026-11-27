# WOT repo files: what they are and where they go

Copy everything in this folder into the root of the new repo, keeping the folder structure.
**Except this file**: it's only a guide, so don't commit it. Some files start with a dot, so Windows
Explorer may hide them. Turn on View → Show → Hidden items to see them.

| File | What it does | Why we need it |
|---|---|---|
| `.gitignore` | Tells git which files never to commit: `.env`, `arduino_secrets.h`, personal Claude files, `node_modules`, databases, zips | The repo is public. This is the main thing that stops the Wi-Fi password and VAPID keys from leaking. |
| `.gitattributes` | Stores text files with LF line endings | We code on Windows and run on the Pi (Linux). Without it, diffs fill up with line-ending changes, and shell scripts can break on the Pi. |
| `.editorconfig` | Same indentation and line endings in every editor | Everyone's editor formats the same way without setup. |
| `.prettierrc` | Prettier formatting settings | The format hook and `npm run lint` use it. Everyone's code, and every agent's, looks the same. |
| `CLAUDE.md` | Instructions Claude Code reads at the start of every session | Every teammate's agent knows the project, the commands and the rules: fixed MQTT format, no secrets, cross-platform code, no emotion claims. |
| `.claude/settings.json` | Shared Claude Code settings: allowed and blocked commands, hooks, plugins | Everyone's agents get the same permissions and hooks, and are offered the same plugins (superpowers) when they open the repo. |
| `.claude/hooks/protect-secrets.mjs` | Runs before every Read/Edit/Write/Bash/Grep call and blocks anything touching `.env` or `arduino_secrets.h` | A second lock next to the `deny` rules. It also catches shell commands like `cat app/.env`. |
| `.claude/hooks/format-on-edit.mjs` | Runs Prettier on every file Claude edits | Consistent formatting without anyone remembering to run it. Does nothing until Prettier is installed in `app/`. |
| `.claude/skills/mqtt-contract/` | Loads when an agent touches MQTT code | The message format can't drift between firmware, Pi app and tools. |
| `.claude/skills/classifier-tuning/` | Loads when changing thresholds or the classifier | Keeps all thresholds in one place, marked as placeholders until they have a source. |
| `.claude/skills/web-push-pwa/` | Loads for notifications, service worker, PWA screens | Covers the parts that commonly break: HTTPS, iOS home screen, removing dead subscriptions. |
| `.claude/skills/pi-deploy/` | Loads when deploying to the Pi | systemd unit, tunnel, logs, the end-to-end test. |
| `.claude/skills/firmware-esp32/` | Loads when editing the Arduino sketch | Wiring, LED codes, diagnostics, solder warning, battery safety. |
| `.claude/skills/exhibition-demo/` | Loads when preparing the 8 December demo | Network fallbacks, demo script, day-before checklist. |
| `.claude/agents/welfare-copy-reviewer.md` | A read-only reviewer agent for UI text, push messages and poster copy | Flags any text that claims the dog is stressed or anxious, matching the lecturer's feedback. |
| `.claude/agents/contract-checker.md` | A read-only agent that checks all MQTT code against the contract | Run it before merging anything that touches MQTT. |
| `docs/mqtt-contract.md` | The fixed MQTT message format, on its own | The single source of truth that the skill and the checker agent point to. |
| `docs/decisions/README.md` | Template for short decision records | Quick material for the oral exam ("why did we pick X?"). |
| `app/.env.example` | Every setting the app needs, with empty secrets and placeholder thresholds | Each person copies it to `app/.env` and fills it in. The real `.env` is never committed. |

## Not included (add yourselves)

- `LICENSE`: GitHub can add MIT when you create the repo, with your names.
- `README.md`: GitHub's public front page. Write it once the app runs; include a Limitations section
  (public broker, placeholder thresholds).
- `app/package.json`: created by `npm init` when the app is scaffolded. Add `prettier` as a devDependency.
- The project code itself: move `spike/` into `firmware/`, `tools/` and `archive/`, and `HANDOFF.md` into `docs/`
  (see the plan doc, section 2). **Never copy `spike/esp32-collar/arduino_secrets.h`.**

## After copying: check it works

1. `git status`: no `.env`, `arduino_secrets.h` or `.zip` in the list.
2. Open the repo in Claude Code, trust the folder, accept the superpowers plugin prompt.
3. `/plugin` shows superpowers. (If the plugin isn't found, fix the name in `.claude/settings.json`.)
4. Ask Claude to "read app/.env": it must be refused.
5. `/agents` lists the two agents. Ask "how does the MQTT message look?" and the mqtt-contract skill should load.
