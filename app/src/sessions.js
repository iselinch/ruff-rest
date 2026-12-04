import { EventEmitter } from 'node:events';
import { SessionTracker, newStats } from './session.js';
import { newBestsFor, personalBests } from './milestones.js';

// Starts and ends training sessions, feeds them classified data, and stores everything in SQLite.
// Emits 'update' when a session starts or ends, and 'alert' when the alert rule fires.
export class Sessions extends EventEmitter {
  constructor(db, rules, { now = Date.now, saveEverySeconds = 30, milestoneMinSessionSeconds = 0 } = {}) {
    super();
    this.milestoneMinSessionSeconds = milestoneMinSessionSeconds;
    this.db = db;
    this.rules = rules;
    this.now = now;
    this.saveEveryMs = saveEverySeconds * 1000;
    this.active = null; // { id, plannedMinutes, tracker, savedAt }

    // Resume a session that was running when the app stopped (crash, reboot, update).
    const open = db.activeSession();
    if (open) {
      const stats = open.liveStats ?? newStats(open.startedAt);
      this.active = this.#makeActive(open.id, open.plannedMinutes, stats);
      this.active.tracker.gap(); // the app was down, so the current stretch is broken
    }
  }

  #makeActive(id, plannedMinutes, stats) {
    const tracker = new SessionTracker(stats, this.rules, {
      onMinute: (m) => this.db.addMinute(id, m),
      onAlert: (a) => this.emit('alert', { sessionId: id, ...a }),
    });
    return { id, plannedMinutes, tracker, savedAt: this.now() };
  }

  start(plannedMinutes = null) {
    if (this.active) {
      const err = new Error('A session is already running');
      err.status = 409;
      err.code = 'SESSION_ALREADY_RUNNING';
      err.sessionId = this.active.id;
      throw err;
    }
    const startedAt = this.now();
    const stats = newStats(startedAt);
    const id = this.db.createSession(startedAt, plannedMinutes, stats);
    this.active = this.#makeActive(id, plannedMinutes, stats);
    this.emit('update');
    return this.db.getSession(id);
  }

  end(id) {
    if (!this.active || this.active.id !== id) {
      const existing = this.db.getSession(id);
      const err = new Error(existing ? 'That session has already ended' : 'No such session');
      err.status = existing ? 409 : 404;
      err.code = existing ? 'SESSION_ALREADY_ENDED' : 'SESSION_NOT_FOUND';
      throw err;
    }
    const endedAt = this.now();
    const report = this.active.tracker.report(endedAt);
    this.db.endSession(id, endedAt, report);
    this.active = null;
    this.emit('update');
    return this.report(id);
  }

  /** Classified data from the harness. Ignored when no session is running. */
  add(chunk) {
    if (!this.active) return;
    this.active.tracker.add(chunk);
    if (chunk.at - this.active.savedAt >= this.saveEveryMs) {
      this.db.saveStats(this.active.id, this.active.tracker.stats);
      this.active.savedAt = chunk.at;
    }
  }

  /** The harness went offline. */
  gap() {
    this.active?.tracker.gap();
  }

  /** Live info for the "While away" screen, or null when home. */
  live() {
    if (!this.active) return null;
    return { id: this.active.id, plannedMinutes: this.active.plannedMinutes, ...this.active.tracker.live(this.now()) };
  }

  report(id) {
    const s = this.db.getSession(id);
    if (!s) return null;
    const newBests = s.endedAt === null ? [] : newBestsFor(this.milestones(), id);
    return { ...s, active: s.endedAt === null, timeline: this.db.minutes(id), newBests };
  }

  /** Personal bests over all ended sessions, and when each was set (src/milestones.js). */
  milestones() {
    return personalBests(this.db.endedSessions(), { minSessionSeconds: this.milestoneMinSessionSeconds });
  }

  list(options) {
    return this.db.listSessions(options);
  }

  lastEnded() {
    return this.db.lastEndedSession();
  }

  /** Save running totals now (on shutdown). */
  flush() {
    if (this.active) this.db.saveStats(this.active.id, this.active.tracker.stats);
  }
}
