import express from 'express';
import { fileURLToPath } from 'node:url';
import { createHash, timingSafeEqual } from 'node:crypto';
import { isPushToken } from './push.js';

// HTTP server: serves the app page and the API (HANDOFF 6.2.6).
//   GET  /api/state              current snapshot + recent history (JSON)
//   GET  /api/live               Server-Sent Events: 'state' on every update, heartbeat every 15 s
//   POST /api/sessions/start     owner leaves; body { plannedMinutes? }; returns the session
//   POST /api/sessions/:id/end   owner is home; returns the report + tip
//   GET  /api/sessions           past sessions, newest first
//   GET  /api/sessions/:id       one report with its per-minute timeline
//   GET  /api/health             is the Pi reachable?
//   POST /api/push/subscribe     store this phone's Expo push token; body { token, platform? }
//   DELETE /api/push/subscribe   remove it; body { token }
// Every error is { error, code, sessionId? } (docs/api.md, "Errors").
// Access key (docs/api.md, "Access key"): when API_KEY is set, every /api path except /api/health needs it,
// as header X-Api-Key, as "Authorization: Bearer <key>", or as ?key= (for EventSource on the web page).
const PLATFORMS = ['android', 'ios'];

const apiError = (status, code, message) => Object.assign(new Error(message), { status, code });

const digest = (s) => createHash('sha256').update(String(s)).digest();
export function keyFromRequest(req) {
  const header = req.get('x-api-key');
  if (header) return header;
  const auth = /^Bearer\s+(.+)$/i.exec(req.get('authorization') ?? '');
  if (auth) return auth[1].trim();
  return typeof req.query?.key === 'string' ? req.query.key : null;
}
// Compares hashes, so the time taken says nothing about how much of the key was right
export const keyMatches = (given, expected) => given != null && timingSafeEqual(digest(given), digest(expected));

export function createServer({ live, sessions, rules, db, now = Date.now, apiKey = '' }) {
  const app = express();
  app.use(express.json());
  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

  const snapshot = () => ({
    ...live.snapshot(),
    session: sessions.live(),
    lastSession: sessions.lastEnded(),
  });

  // Open, so the app can tell "Pi unreachable" from "wrong access key"
  app.get('/api/health', (_req, res) => res.json({ ok: true, time: now() }));

  if (apiKey) {
    app.use('/api', (req, _res, next) => {
      if (!keyMatches(keyFromRequest(req), apiKey)) throw apiError(401, 'INVALID_API_KEY', 'Missing or wrong access key');
      next();
    });
  }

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

  app.get('/api/sessions', (_req, res) => res.json(sessions.list()));

  app.get('/api/sessions/:id', (req, res) => {
    const r = sessions.report(Number(req.params.id));
    if (!r) throw apiError(404, 'SESSION_NOT_FOUND', 'No such session');
    res.json(r);
  });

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

  app.use('/api', () => {
    throw apiError(404, 'NOT_FOUND', 'Not found');
  });

  // Errors from the routes and the session logic carry an HTTP status and a code
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') Object.assign(err, { code: 'INVALID_JSON', message: 'Body is not valid JSON' });
    const status = err.status ?? err.statusCode ?? 500;
    if (status >= 500) console.error(err);
    res.status(status).json({
      error: status >= 500 ? 'Something went wrong on the Pi' : err.message,
      code: status >= 500 ? 'SERVER_ERROR' : (err.code ?? 'BAD_REQUEST'),
      ...(err.sessionId !== undefined && { sessionId: err.sessionId }),
    });
  });

  return app;
}
