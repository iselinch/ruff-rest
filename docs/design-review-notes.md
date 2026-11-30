# Design review notes: Nora_v1

Source: Figma `WOT_designforslag`, page `Nora_v1` (2:3), read 30 November 2026.

Working rule until the final review: **follow the Figma**, including its wording and illustrations.

## Decided (30 November, Ben)

- **Demo mode.** The start screen shows "Create account" and "Sign in", but neither creates an account
  or checks anything. Both go straight to Home.
- **Keep it simple and follow the Figma** for controls (play / pause) and layout.
- **Pause and stop.** Pause only pauses. A stop button in the same style, beside it, ends the session.
- **Status dot.** Green: good and connected. Red: offline. Yellow: any other status.
- **Dog illustrations stay**, including the sad one. Purpose: show a major irregularity in the dog's
  pattern and help the owner empathise by looking at the pattern.
- **Figma wording stays** ("calm", "calmed down", "restless").
- **Numbers in the Figma are only there to show the look.** Sample data in the app may differ.
- **Small mistakes get their intended version:** "LOGO" → "Ruff Rest", "Traning" → "Training",
  "Prosent %" → "Percent %", "Golden Retriver" → "Golden Retriever", bottom bar on every screen
  except Start.

## To discuss with the group: Wednesday 2 December

1. **Session buttons.** We add a stop button beside pause (not in the Figma): pause pauses, stop ends. Is the group
   happy with that instead of "Leaving now" / "I'm home" from the repo plan and demo script?
2. **Harness offline.** We add a status dot (green, yellow, red) on the dog picture in the top bar. Is that enough,
   and should simulated data be yellow, as it is now?
3. **"This is a suggestion, not a diagnosis."** Missing in the Figma, but `docs/api.md` now says to
   always show it near the tip. Keep it, and where?
4. **Sad dog rule.** Which pattern counts as a "major irregularity"? The backend must return it
   (`CLAUDE.md`: the app never computes states). It needs a source or a "placeholder" label.
5. **Pause on the Pi.** iselinch has built sessions, reports, history and tips, but not pause, so the Pi keeps counting
   while the app is paused. Add a pause endpoint, or drop pause? Also missing: notifications and the sad-dog pattern.
6. **Fourth tab.** It is called "Tips" but has a bell icon and leads to Notifications. Which is it?
7. **Stock images.** Some Figma images are named AdobeStock. Who has the licence, and does it allow them in a
   public repo? (The setup doc calls the repo public; it is private today.)

## Parked for the final review

Claude's disagreements with the choices above. Follow the Figma for now; raise these once, at the final review.

| Choice | Concern | Conflicts with |
|---|---|---|
| Sad dog illustration | Shows an emotion that movement data cannot prove | `CLAUDE.md` rules; lecturer feedback quoted in `welfare-copy-reviewer` |
| Guilt as a design intent | Can read as blaming the owner, and the tip may land badly | `welfare-copy-reviewer` rule 5 |
| "Calm" / "calmed down" | Can be read as a feeling. "Resting" / "settled" are the repo's movement words | `welfare-copy-reviewer` rule 1 |
| "Personal best" for calm minutes | Presents a placeholder threshold as an achievement | Placeholder rule in `CLAUDE.md` |
| No disclaimer | Hides uncertainty (point 3 above) | `welfare-copy-reviewer` rule 4 |
| Status dot by colour alone | Red and green look alike to some people; add a word or icon | `expo-mobile` accessibility |
| Play / pause / stop icons only | Need spoken labels for screen readers | `expo-mobile` accessibility rules |
