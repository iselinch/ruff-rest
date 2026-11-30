import express from 'express';
import { fileURLToPath } from 'node:url';

// HTTP server: serves the app page and the API (HANDOFF 6.2.6).
//   GET  /api/state              current snapshot + recent history (JSON)
//   GET  /api/live               Server-Sent Events: 'state' on every update, heartbeat every 15 s
//   POST /api/sessions/start     owner leaves; body { plannedMinutes? }; returns the session
//   POST /api/sessions/:id/end   owner is home; returns the report + tip
//   GET  /api/sessions           past sessions, newest first
//   GET  /api/sessions/:id       one report with its per-minute timeline
export function createServer({ live, sessions, rules }) {
  const app = express();
  app.use(express.json());
  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

  const snapshot = () => ({
    ...live.snapshot(),
    session: sessions.live(),
    lastSession: sessions.lastEnded(),
  });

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
      return res.status(400).json({ error: 'plannedMinutes must be a whole number of minutes' });
    }
    res.status(201).json(sessions.start(planned ?? null));
  });

  app.post('/api/sessions/:id/end', (req, res) => {
    res.json(sessions.end(Number(req.params.id)));
  });

  app.get('/api/sessions', (_req, res) => res.json(sessions.list()));

  app.get('/api/sessions/:id', (req, res) => {
    const r = sessions.report(Number(req.params.id));
    if (!r) return res.status(404).json({ error: 'No such session' });
    res.json(r);
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  // Errors thrown by the session logic carry an HTTP status
  app.use((err, _req, res, _next) => {
    if (!err.status) console.error(err);
    res.status(err.status ?? 500).json({ error: err.message, sessionId: err.sessionId });
  });

  return app;
}
