import express from 'express';
import { fileURLToPath } from 'node:url';
import { isPushToken } from './push.js';
import { decodePhoto, localIsoDate, validateProfile } from './profile.js';

// HTTP server: serves the app page and the API (HANDOFF 6.2.6).
//   GET  /api/state              current snapshot + recent history (JSON)
//   GET  /api/live               Server-Sent Events: 'state' on every update, heartbeat every 15 s
//   POST /api/sessions/start     owner leaves; body { plannedMinutes? }; returns the session
//   POST /api/sessions/:id/end   owner is home; returns the report + tip
//   GET  /api/sessions           past sessions, newest first; ?limit=10&before=<startedAt> for the next page
//   GET  /api/sessions/:id       one report with its per-minute timeline and the personal bests it set
//   GET  /api/milestones         personal bests and when each was set, newest first
//   GET  /api/health             is the Pi reachable?
//   POST /api/push/subscribe     store this phone's Expo push token; body { token, platform? }
//   DELETE /api/push/subscribe   remove it; body { token }
//   GET  /api/profile            the dog's profile (404 PROFILE_NOT_SET before the first save)
//   PUT  /api/profile            save it; body { name, fullName?, birthday?, breed?, motto? }
//   GET  /api/profile/photo      the dog's photo (JPEG or PNG), 404 PHOTO_NOT_SET before one is saved
//   PUT  /api/profile/photo      save it; body { type: "image/jpeg" | "image/png", data: base64 }
// Every error is { error, code, sessionId?, field? } (docs/api.md, "Errors").
const PLATFORMS = ['android', 'ios'];

const apiError = (status, code, message) => Object.assign(new Error(message), { status, code });

export function createServer({ live, sessions, rules, db, now = Date.now }) {
  const app = express();
  // A photo is bigger than the default 100 kB, so its route has its own parser and comes first.
  app.put('/api/profile/photo', express.json({ limit: '12mb' }), (req, res) => {
    db.savePhoto(decodePhoto(req.body), now());
    res.status(204).end();
  });
  app.use(express.json());
  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

  const snapshot = () => ({
    ...live.snapshot(),
    session: sessions.live(),
    lastSession: sessions.lastEnded(),
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true, time: now() }));

  app.get('/api/state', (_req, res) => res.json({ ...snapshot(), history: live.history }));

  app.get('/api/live', (req, res) => {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // keeps tunnels/proxies from buffering the stream
    });
    res.flushHeaders();
    const write = (snap) => res.write(`event: state\ndata: ${JSON.stringify(snap)}\n\n`);
    const send = () => write(snapshot());
    write({ ...snapshot(), history: live.history });
    live.on('update', send);
    sessions.on('update', send);
    const heartbeat = setInterval(() => res.write(': ping\n\n'), 15000);
    req.on('close', () => {
      clearInterval(heartbeat);
      live.off('update', send);
      sessions.off('update', send);
    });
  });

  app.get('/api/rules', (_req, res) => res.json(rules));

  app.post('/api/sessions/start', (req, res) => {
    const planned = req.body?.plannedMinutes;
    if (planned !== undefined && planned !== null && !(Number.isInteger(planned) && planned > 0 && planned <= 24 * 60)) {
      throw apiError(400, 'INVALID_PLANNED_MINUTES', 'plannedMinutes must be a whole number from 1 to 1440');
    }
    res.status(201).json(sessions.start(planned ?? null));
  });

  app.post('/api/sessions/:id/end', (req, res) => {
    res.json(sessions.end(Number(req.params.id)));
  });

  app.get('/api/sessions', (req, res) => {
    const { limit = '100', before } = req.query;
    if (!/^\d+$/.test(limit) || Number(limit) < 1 || Number(limit) > 100) {
      throw apiError(400, 'INVALID_LIMIT', 'limit must be a whole number from 1 to 100');
    }
    if (before !== undefined && !/^\d+$/.test(before)) {
      throw apiError(400, 'INVALID_BEFORE', 'before must be a time in milliseconds');
    }
    res.json(sessions.list({ limit: Number(limit), ...(before !== undefined && { before: Number(before) }) }));
  });

  app.get('/api/sessions/:id', (req, res) => {
    const r = sessions.report(Number(req.params.id));
    if (!r) throw apiError(404, 'SESSION_NOT_FOUND', 'No such session');
    res.json(r);
  });

  app.get('/api/milestones', (_req, res) => res.json(sessions.milestones()));

  app.post('/api/push/subscribe', (req, res) => {
    const { token, platform } = req.body ?? {};
    if (!isPushToken(token)) throw apiError(400, 'INVALID_PUSH_TOKEN', 'token must be an Expo push token');
    if (platform !== undefined && platform !== null && !PLATFORMS.includes(platform)) {
      throw apiError(400, 'INVALID_PLATFORM', 'platform must be "android" or "ios"');
    }
    const { created, ...stored } = db.addPushToken(token, platform, now());
    res.status(created ? 201 : 200).json(stored);
  });

  app.delete('/api/push/subscribe', (req, res) => {
    const { token } = req.body ?? {};
    if (typeof token !== 'string' || token === '') throw apiError(400, 'INVALID_PUSH_TOKEN', 'token is missing');
    db.removePushToken(token);
    res.status(204).end();
  });

  app.get('/api/profile', (_req, res) => {
    const profile = db.getProfile();
    if (!profile) throw apiError(404, 'PROFILE_NOT_SET', 'No profile saved yet');
    res.json(profile);
  });

  app.get('/api/profile/photo', (_req, res) => {
    const photo = db.getPhoto();
    if (!photo) throw apiError(404, 'PHOTO_NOT_SET', 'No photo saved yet');
    res.set({ 'Content-Type': photo.type, 'Cache-Control': 'no-cache' }).send(Buffer.from(photo.data));
  });

  app.put('/api/profile', (req, res) => {
    res.json(db.saveProfile(validateProfile(req.body, localIsoDate(now())), now()));
  });

  app.use('/api', () => {
    throw apiError(404, 'NOT_FOUND', 'Not found');
  });

  // Errors from the routes and the session logic carry an HTTP status and a code
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.too.large') Object.assign(err, { code: 'INVALID_PHOTO', message: 'The photo is too big' });
    if (err.type === 'entity.parse.failed') Object.assign(err, { code: 'INVALID_JSON', message: 'Body is not valid JSON' });
    const status = err.status ?? err.statusCode ?? 500;
    if (status >= 500) console.error(err);
    res.status(status).json({
      error: status >= 500 ? 'Something went wrong on the Pi' : err.message,
      code: status >= 500 ? 'SERVER_ERROR' : (err.code ?? 'BAD_REQUEST'),
      ...(err.sessionId !== undefined && { sessionId: err.sessionId }),
      ...(err.field && { field: err.field }),
    });
  });

  return app;
}
