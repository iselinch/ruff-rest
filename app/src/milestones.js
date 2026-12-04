// Personal bests ("Breakthroughs" in the app), worked out from the ended sessions. Pure, so it is tested
// on its own and always agrees with the stored sessions: nothing extra is saved.
//
// Three bests, each with the session that set it:
//   homeAlone     longest session (owner away), in seconds        higher is better
//   longestRest   longest calm stretch in one session, seconds    higher is better
//   fastestSettle shortest time from start to settled, seconds   lower is better (only sessions that settled)
// `updates` lists every time a best was set or beaten, newest first; `previous` is null for the first one.

export const KINDS = [
  { kind: 'homeAlone', value: (s) => s.durationSeconds, better: (a, b) => a > b, min: 1 },
  { kind: 'longestRest', value: (s) => s.longestCalmSeconds, better: (a, b) => a > b, min: 1 },
  { kind: 'fastestSettle', value: (s) => s.settleSeconds, better: (a, b) => a < b, min: 0 },
];

/**
 * @param sessions ended sessions in any order (db rows as toSession gives them)
 * @param minSessionSeconds shorter sessions (a quick test tap) never count
 */
export function personalBests(sessions, { minSessionSeconds = 0 } = {}) {
  const counted = sessions
    .filter((s) => s.endedAt !== null && s.durationSeconds !== null && s.durationSeconds >= minSessionSeconds)
    .sort((a, b) => a.endedAt - b.endedAt || a.id - b.id);

  const bests = Object.fromEntries(KINDS.map(({ kind }) => [kind, null]));
  const updates = [];
  for (const s of counted) {
    for (const { kind, value, better, min } of KINDS) {
      const v = value(s);
      if (v === null || v === undefined || v < min) continue; // e.g. never settled, or no calm stretch
      const current = bests[kind];
      if (current && !better(v, current.seconds)) continue;
      bests[kind] = { seconds: v, sessionId: s.id, at: s.endedAt };
      updates.push({ kind, seconds: v, previousSeconds: current?.seconds ?? null, sessionId: s.id, at: s.endedAt });
    }
  }
  // Newest session first; within one session the order of KINDS (sort is stable).
  updates.sort((a, b) => b.at - a.at || b.sessionId - a.sessionId);
  return { bests, updates };
}

/** The bests one session set or beat, for its report. */
export const newBestsFor = (milestones, sessionId) =>
  milestones.updates.filter((u) => u.sessionId === sessionId);
