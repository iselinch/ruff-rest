// SQLite storage (HANDOFF 6.2.4), using Node's built-in node:sqlite (Node 22.13+), so nothing has to be
// compiled on the Pi. One file, default data/puppy.db.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS sessions (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at           INTEGER NOT NULL,      -- ms since 1970 (UTC)
  ended_at             INTEGER,               -- NULL while the owner is away
  planned_minutes      INTEGER,
  settle_seconds       INTEGER,               -- NULL = never settled
  restless_episodes    INTEGER,
  restless_seconds     INTEGER,
  longest_calm_seconds INTEGER,
  offline_seconds      INTEGER,
  alert_sent_at        INTEGER,               -- first alert, NULL if none
  alert_count          INTEGER,
  tip                  TEXT,                  -- longer | same | shorter | unknown
  tip_reason           TEXT,
  live_stats           TEXT                   -- running totals while active, so a restart can resume
);
CREATE TABLE IF NOT EXISTS minute_summaries (
  session_id       INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  minute_start     INTEGER NOT NULL,
  mean_activity    REAL NOT NULL,
  restless_seconds INTEGER NOT NULL,
  data_seconds     INTEGER NOT NULL,
  PRIMARY KEY (session_id, minute_start)
);
CREATE TABLE IF NOT EXISTS push_subscriptions (
  token      TEXT PRIMARY KEY,                -- ExponentPushToken[...]
  platform   TEXT,                            -- android | ios | NULL
  created_at INTEGER NOT NULL                 -- ms since 1970 (UTC)
);
CREATE TABLE IF NOT EXISTS dog_profile (
  id         INTEGER PRIMARY KEY CHECK (id = 1), -- one dog per Pi, so one row
  name       TEXT NOT NULL,
  full_name  TEXT NOT NULL,
  birthday   TEXT,                            -- YYYY-MM-DD, NULL if not given
  breed      TEXT NOT NULL,
  motto      TEXT NOT NULL,
  updated_at INTEGER NOT NULL                 -- ms since 1970 (UTC)
);
CREATE TABLE IF NOT EXISTS dog_photo (
  id         INTEGER PRIMARY KEY CHECK (id = 1), -- one photo, of the one dog
  type       TEXT NOT NULL,                   -- image/jpeg | image/png
  data       BLOB NOT NULL,
  updated_at INTEGER NOT NULL                 -- ms since 1970 (UTC)
);
`;

const toSession = (row) =>
  row && {
    id: row.id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    plannedMinutes: row.planned_minutes,
    durationSeconds: row.ended_at ? Math.round((row.ended_at - row.started_at) / 1000) : null,
    settleSeconds: row.settle_seconds,
    restlessEpisodes: row.restless_episodes,
    restlessSeconds: row.restless_seconds,
    longestCalmSeconds: row.longest_calm_seconds,
    offlineSeconds: row.offline_seconds,
    alertSentAt: row.alert_sent_at,
    alertCount: row.alert_count,
    tip: row.tip,
    tipReason: row.tip_reason,
  };

export function openDb(file = 'data/puppy.db') {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);

  const q = {
    insert: db.prepare('INSERT INTO sessions (started_at, planned_minutes, live_stats) VALUES (?, ?, ?)'),
    active: db.prepare('SELECT * FROM sessions WHERE ended_at IS NULL ORDER BY id DESC LIMIT 1'),
    get: db.prepare('SELECT * FROM sessions WHERE id = ?'),
    list: db.prepare('SELECT * FROM sessions WHERE started_at < ? ORDER BY started_at DESC LIMIT ?'),
    allEnded: db.prepare('SELECT * FROM sessions WHERE ended_at IS NOT NULL ORDER BY ended_at'),
    lastEnded: db.prepare('SELECT * FROM sessions WHERE ended_at IS NOT NULL ORDER BY ended_at DESC LIMIT 1'),
    saveStats: db.prepare('UPDATE sessions SET live_stats = ? WHERE id = ?'),
    end: db.prepare(`UPDATE sessions SET ended_at = ?, settle_seconds = ?, restless_episodes = ?, restless_seconds = ?,
      longest_calm_seconds = ?, offline_seconds = ?, alert_sent_at = ?, alert_count = ?, tip = ?, tip_reason = ?,
      live_stats = NULL WHERE id = ?`),
    minute: db.prepare(`INSERT INTO minute_summaries (session_id, minute_start, mean_activity, restless_seconds, data_seconds)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (session_id, minute_start) DO UPDATE SET
        mean_activity = (mean_activity * data_seconds + excluded.mean_activity * excluded.data_seconds)
                        / MAX(1, data_seconds + excluded.data_seconds),
        restless_seconds = restless_seconds + excluded.restless_seconds,
        data_seconds = data_seconds + excluded.data_seconds`),
    minutes: db.prepare(`SELECT minute_start, mean_activity, restless_seconds, data_seconds
      FROM minute_summaries WHERE session_id = ? ORDER BY minute_start`),
    pushInsert: db.prepare('INSERT INTO push_subscriptions (token, platform, created_at) VALUES (?, ?, ?) ON CONFLICT (token) DO NOTHING'),
    pushGet: db.prepare('SELECT token, created_at FROM push_subscriptions WHERE token = ?'),
    pushDelete: db.prepare('DELETE FROM push_subscriptions WHERE token = ?'),
    pushAll: db.prepare('SELECT token FROM push_subscriptions ORDER BY created_at'),
    profileGet: db.prepare(`SELECT dog_profile.*, dog_photo.updated_at AS photo_updated_at
      FROM dog_profile LEFT JOIN dog_photo ON dog_photo.id = 1 WHERE dog_profile.id = 1`),
    photoGet: db.prepare('SELECT type, data, updated_at FROM dog_photo WHERE id = 1'),
    photoSave: db.prepare(`INSERT INTO dog_photo (id, type, data, updated_at) VALUES (1, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET type = excluded.type, data = excluded.data, updated_at = excluded.updated_at`),
    profileSave: db.prepare(`INSERT INTO dog_profile (id, name, full_name, birthday, breed, motto, updated_at)
      VALUES (1, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET name = excluded.name, full_name = excluded.full_name,
        birthday = excluded.birthday, breed = excluded.breed, motto = excluded.motto, updated_at = excluded.updated_at`),
  };

  return {
    raw: db,
    createSession(startedAt, plannedMinutes, stats) {
      const r = q.insert.run(startedAt, plannedMinutes ?? null, JSON.stringify(stats));
      return Number(r.lastInsertRowid);
    },
    activeSession() {
      const row = q.active.get();
      return row ? { ...toSession(row), liveStats: row.live_stats ? JSON.parse(row.live_stats) : null } : null;
    },
    getSession: (id) => toSession(q.get.get(id)),
    /** Newest first. `before` (ms) gives the sessions that started earlier, for "Show more". */
    listSessions: ({ limit = 100, before = Number.MAX_SAFE_INTEGER } = {}) => q.list.all(before, limit).map(toSession),
    lastEndedSession: () => toSession(q.lastEnded.get()),
    /** Every ended session, oldest first, for the personal bests. */
    endedSessions: () => q.allEnded.all().map(toSession),
    saveStats: (id, stats) => q.saveStats.run(JSON.stringify(stats), id),
    endSession(id, endedAt, r) {
      q.end.run(endedAt, r.settleSeconds, r.restlessEpisodes, r.restlessSeconds, r.longestCalmSeconds,
        r.offlineSeconds, r.firstAlertAt, r.alertCount, r.tip, r.tipReason, id);
    },
    addMinute: (id, m) => q.minute.run(id, m.minuteStart, m.meanActivity, m.restlessSeconds, m.dataSeconds),
    minutes: (id) =>
      q.minutes.all(id).map((m) => ({
        minuteStart: m.minute_start,
        meanActivity: Math.round(m.mean_activity * 10) / 10,
        restlessSeconds: m.restless_seconds,
        dataSeconds: m.data_seconds,
      })),
    /** Store a push token once. Returns { created, token, createdAt }. */
    addPushToken(token, platform, createdAt) {
      const created = q.pushInsert.run(token, platform ?? null, createdAt).changes > 0;
      const row = q.pushGet.get(token);
      return { created, token: row.token, createdAt: row.created_at };
    },
    removePushToken: (token) => q.pushDelete.run(token).changes > 0,
    pushTokens: () => q.pushAll.all().map((r) => r.token),
    /** The dog's profile, or null before the owner has saved one. */
    getProfile() {
      const r = q.profileGet.get();
      return r
        ? { name: r.name, fullName: r.full_name, birthday: r.birthday, breed: r.breed, motto: r.motto,
            updatedAt: r.updated_at, photoUpdatedAt: r.photo_updated_at ?? null }
        : null;
    },
    /** Store a profile checked by validateProfile (profile.js). Returns it as getProfile does. */
    saveProfile(p, updatedAt) {
      q.profileSave.run(p.name, p.fullName, p.birthday, p.breed, p.motto, updatedAt);
      return this.getProfile();
    },
    /** The dog's photo as { type, data: Uint8Array, updatedAt }, or null. */
    getPhoto() {
      const r = q.photoGet.get();
      return r ? { type: r.type, data: r.data, updatedAt: r.updated_at } : null;
    },
    savePhoto: (photo, updatedAt) => q.photoSave.run(photo.type, photo.data, updatedAt),
    close: () => db.close(),
  };
}
