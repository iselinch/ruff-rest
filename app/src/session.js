// Session logic (HANDOFF 6.2.3). Runs only between "Leaving now" and "I'm home".
// It is fed one classified second at a time and keeps running totals, so it never needs raw samples.
//
// ALL numbers in `rules` and the tip rules below are PLACEHOLDERS. They must come from a cited source
// (dog trainer, vet guide, or literature on gradual home-alone training) before the exhibition.

export const DEFAULT_RULES = {
  // Tuned 4 Dec 2026 (owner request, still placeholders): a restless spell needs a longer run of movement,
  // and settling registers sooner and is not undone by a short shift of position.
  episodeMinSeconds: 30, // N: restless this long in a row = one restless spell (was 10)
  settleCalmSeconds: 120, // M: first calm stretch this long = "settled" (was 180)
  calmBreakSeconds: 15, // restless this long in a row ends a calm stretch; shorter blips (rolling over) do not
  alertAfterSeconds: 300, // K: restless this long in a row = alert
  alertCooldownSeconds: 600, // no second alert within this time
  // Tip rules
  longerMaxSettleSeconds: 300, // settled within 5 min…
  longerMaxRestlessShare: 0.1, // …and restless at most 10% of the time → try longer
  shorterMinRestlessShare: 0.5, // restless at least half the time → go shorter
  minDataShare: 0.5, // less data than this → no tip, not enough data
};

/** Fresh running totals for a new session. Plain data, so it can be saved as JSON and restored. */
export function newStats(startedAt) {
  return {
    startedAt,
    lastAt: startedAt,
    dataSeconds: 0, // seconds we actually had data for
    restlessSeconds: 0,
    restlessEpisodes: 0,
    settledAt: null, // ms when the first long-enough calm stretch began
    longestCalmSeconds: 0,
    calm: null, // current calm stretch { startedAt }, which may hold blips shorter than calmBreakSeconds
    run: { state: null, seconds: 0, startedAt: null }, // current unbroken stretch
    lastRestlessAt: null, // end of the most recent restless episode (or now, if in one)
    alerts: [], // ms timestamps of alerts sent
    minute: null, // { start, activitySum, n, restlessSeconds, dataSeconds }
  };
}

export class SessionTracker {
  /**
   * @param stats   running totals (from newStats or restored from the database)
   * @param rules   thresholds, see DEFAULT_RULES
   * @param onMinute called with a finished minute summary
   * @param onAlert  called when the alert rule fires
   */
  constructor(stats, rules = DEFAULT_RULES, { onMinute = () => {}, onAlert = () => {} } = {}) {
    this.stats = stats;
    this.rules = { ...DEFAULT_RULES, ...rules };
    this.onMinute = onMinute;
    this.onAlert = onAlert;
  }

  /** One classified chunk of data: { at (ms, Pi clock), state, activity, seconds (usually 1) }. */
  add({ at, state, activity, seconds = 1 }) {
    const s = this.stats;
    const r = this.rules;
    this.#rollMinute(at);

    s.dataSeconds += seconds;
    s.lastAt = at;
    const m = s.minute;
    m.activitySum += activity * seconds;
    m.n += seconds;
    m.dataSeconds += seconds;

    if (s.run.state === state) s.run.seconds += seconds;
    else this.#newRun(state, at, seconds);

    if (state === 'restless') {
      s.restlessSeconds += seconds;
      m.restlessSeconds += seconds;
      // Count the episode once, the moment the run becomes long enough
      if (s.run.seconds >= r.episodeMinSeconds && s.run.seconds - seconds < r.episodeMinSeconds) {
        s.restlessEpisodes += 1;
      }
      if (s.run.seconds >= r.episodeMinSeconds) s.lastRestlessAt = at;
      if (s.run.seconds >= r.alertAfterSeconds) this.#maybeAlert(at);
      if (s.run.seconds >= r.calmBreakSeconds) s.calm = null;
    } else {
      if (!s.calm) s.calm = { startedAt: at - seconds * 1000 };
      const calmSeconds = (at - s.calm.startedAt) / 1000;
      s.longestCalmSeconds = Math.max(s.longestCalmSeconds, calmSeconds);
      if (s.settledAt === null && calmSeconds >= r.settleCalmSeconds) s.settledAt = s.calm.startedAt;
    }
  }

  /** The harness went silent. Silence is not calm, so the current stretch ends here. */
  gap() {
    this.stats.run = { state: null, seconds: 0, startedAt: null };
    this.stats.calm = null;
  }

  #newRun(state, at, seconds) {
    this.stats.run = { state, seconds, startedAt: at - seconds * 1000 };
  }

  #maybeAlert(at) {
    const last = this.stats.alerts.at(-1);
    if (last !== undefined && at - last < this.rules.alertCooldownSeconds * 1000) return;
    this.stats.alerts.push(at);
    this.onAlert({ at, restlessForSeconds: this.stats.run.seconds });
  }

  #rollMinute(at) {
    const start = Math.floor(at / 60000) * 60000;
    if (this.stats.minute && this.stats.minute.start !== start) this.flushMinute();
    if (!this.stats.minute) this.stats.minute = { start, activitySum: 0, n: 0, restlessSeconds: 0, dataSeconds: 0 };
  }

  /** Emit the current partial minute (called on minute change and when the session ends). */
  flushMinute() {
    const m = this.stats.minute;
    if (m && m.n > 0) {
      this.onMinute({
        minuteStart: m.start,
        meanActivity: Math.round((m.activitySum / m.n) * 10) / 10,
        restlessSeconds: m.restlessSeconds,
        dataSeconds: m.dataSeconds,
      });
    }
    this.stats.minute = null;
  }

  /** What the "While away" screen needs. */
  live(now) {
    const s = this.stats;
    return {
      startedAt: s.startedAt,
      elapsedSeconds: Math.round((now - s.startedAt) / 1000),
      settled: s.settledAt !== null,
      restlessEpisodes: s.restlessEpisodes,
      lastRestlessAt: s.lastRestlessAt,
      restlessRunSeconds: s.run.state === 'restless' ? s.run.seconds : 0,
      alerts: s.alerts.length,
    };
  }

  /** Final numbers for the report. */
  report(endedAt) {
    this.flushMinute();
    const s = this.stats;
    const durationSeconds = Math.max(0, Math.round((endedAt - s.startedAt) / 1000));
    const numbers = {
      durationSeconds,
      settleSeconds: s.settledAt === null ? null : Math.max(0, Math.round((s.settledAt - s.startedAt) / 1000)),
      restlessEpisodes: s.restlessEpisodes,
      restlessSeconds: Math.round(s.restlessSeconds),
      longestCalmSeconds: Math.round(s.longestCalmSeconds),
      dataSeconds: Math.round(s.dataSeconds),
      offlineSeconds: Math.max(0, durationSeconds - Math.round(s.dataSeconds)),
      alertCount: s.alerts.length,
      firstAlertAt: s.alerts[0] ?? null,
    };
    return { ...numbers, ...nextStepTip(numbers, this.rules) };
  }
}

/**
 * Next-step tip (HANDOFF 6.2.3). Placeholder rules:
 *   not enough data                      → no suggestion
 *   alert fired, never settled, or restless ≥ 50% of the time → shorter
 *   settled within 5 min and restless ≤ 10% of the time       → longer
 *   anything else                                             → same
 */
export function nextStepTip(n, rules = DEFAULT_RULES) {
  const r = { ...DEFAULT_RULES, ...rules };
  if (n.durationSeconds === 0 || n.dataSeconds / n.durationSeconds < r.minDataShare) {
    return { tip: 'unknown', tipReason: 'The harness sent too little data this time to suggest a next step.' };
  }
  const restlessShare = n.restlessSeconds / n.dataSeconds;
  if (n.alertCount > 0) {
    return { tip: 'shorter', tipReason: 'The puppy was restless for a long stretch, so a shorter absence next time may be easier.' };
  }
  if (restlessShare >= r.shorterMinRestlessShare) {
    return { tip: 'shorter', tipReason: 'The puppy was restless for much of the time, so a shorter absence next time may be easier.' };
  }
  if (n.settleSeconds === null) {
    return { tip: 'shorter', tipReason: 'The puppy did not settle into a longer calm stretch, so a shorter absence next time may be easier.' };
  }
  if (n.settleSeconds <= r.longerMaxSettleSeconds && restlessShare <= r.longerMaxRestlessShare) {
    return { tip: 'longer', tipReason: 'The puppy settled quickly and stayed mostly calm, so you could try a little longer next time.' };
  }
  return { tip: 'same', tipReason: 'The puppy settled, with some restless spells. Repeating the same length next time may help.' };
}
