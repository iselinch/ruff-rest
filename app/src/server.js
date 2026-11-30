import express from 'express';
import { fileURLToPath } from 'node:url';

// HTTP server: serves the live page and the live API.
//   GET /api/state  current snapshot + recent history (JSON)
//   GET /api/live   Server-Sent Events: 'state' event on every update and a heartbeat every 15 s
export function createServer(live) {
  const app = express();
  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

  app.get('/api/state', (_req, res) => {
    res.json({ ...live.snapshot(), history: live.history });
  });

  app.get('/api/live', (req, res) => {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // keeps tunnels/proxies from buffering the stream
    });
    res.flushHeaders();
    const send = (snap) => res.write(`event: state\ndata: ${JSON.stringify(snap)}\n\n`);
    send({ ...live.snapshot(), history: live.history });
    live.on('update', send);
    const heartbeat = setInterval(() => res.write(': ping\n\n'), 15000);
    req.on('close', () => {
      clearInterval(heartbeat);
      live.off('update', send);
    });
  });

  return app;
}
