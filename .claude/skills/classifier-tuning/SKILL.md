---
name: classifier-tuning
description: Use when changing the resting/restless classifier, the activity calculation, any threshold (activity mg, restless episode N, settle time M, alert time K, cooldown) or the next-step tip rules, or when working with recorded labelled CSV data from the dog.
---

# Classifier and thresholds

## How it works (keep these as pure functions with tests)

1. Total acceleration per sample: `|a| = sqrt(x² + y² + z²)` (mg).
2. **Activity** = standard deviation of `|a|` over the last 2 seconds (20 samples at 10 Hz).
3. **State** = `restless` if activity > `ACTIVITY_THRESHOLD_MG`, else `resting`. Updated once per second.

Session logic (only between "Leaving now" and "I'm home"):

| Name | Placeholder | Meaning |
|---|---|---|
| `ACTIVITY_THRESHOLD_MG` | 60 | restless above this |
| `RESTLESS_EPISODE_S` (N) | 30 | restless this many seconds in a row = one episode |
| `SETTLE_CALM_MIN` (M) | 2 | first calm stretch this long = "settled" (movement under 15 s, `CALM_BREAK_SECONDS`, does not break it) |
| `ALERT_RESTLESS_MIN` (K) | 5 | restless this long in a row → push alert |
| `ALERT_COOLDOWN_MIN` | 10 | no second alert within this time |

## Rules

- All values live in **one config file** (env vars with defaults). Never hard-code them elsewhere.
- **Every value is a placeholder** until it has a source: our own recordings (for the mg threshold)
  or a dog trainer / vet guide / literature (for N, M, K and the tip rules). Keep a comment next to each
  value naming its source, and say "placeholder" until it has one. The poster must state the sources.
- Measured so far: ~1–2 mg when still on a table, 50–220 mg when handled. Not yet measured on the dog.

## Tuning from recordings

1. Record labelled data with `tools/test-page/index.html` (Start recording, set label: lying, sleeping,
   sniffing, walking, playing). Download the CSV. Supervised only; never leave the dog alone with the unit.
2. Raw recordings go in `recordings/raw/` (gitignored). Commit only small anonymised samples if needed for tests.
3. Compute activity per labelled window; pick the threshold that best separates resting labels
   (lying, sleeping) from active ones. Report how many windows were misclassified at the chosen value.
4. Write the chosen value, date and recording file name in the config comment.

## Tip rules (placeholders)

- Settled quickly and stayed calm → "try a little longer next time"
- Mixed → "repeat the same length"
- Alert fired or mostly restless → "go shorter next time"

Wording must describe settling and restlessness only. Never say the dog is stressed, anxious or sad.

## Checklist before finishing

- [ ] Tests cover: still data → resting, moving data → restless, a single twitch is not an episode
- [ ] Every changed value has a source comment (or "placeholder")
- [ ] No threshold hard-coded outside the config file
