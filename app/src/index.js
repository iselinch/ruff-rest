import mqtt from 'mqtt';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { config } from './config.js';
import { parseMessage } from './message.js';
import { LiveState } from './live.js';
import { openDb } from './db.js';
import { Sessions } from './sessions.js';
import { createServer } from './server.js';
import Expo from 'expo-server-sdk';
import { PushSender, restlessAlertMessage, deviceOfflineMessage, offlineAlertDue } from './push.js';

const log = (...a) => console.log(new Date().toISOString(), ...a);
const appDir = fileURLToPath(new URL('..', import.meta.url));

export function start(cfg = config) {
  const now = cfg.now ?? Date.now;
  const live = new LiveState({ ...cfg, now });
  const dbFile = cfg.dbFile === ':memory:' ? ':memory:' : resolve(appDir, cfg.dbFile);
  const db = openDb(dbFile);
  const sessions = new Sessions(db, cfg.rules, { now });
  if (sessions.active) log(`Resumed session ${sessions.active.id} that was running before the restart`);
  let lastState = null;

  const push = new PushSender({
    db,
    client: cfg.pushClient ?? new Expo({ accessToken: cfg.expoAccessToken || undefined }),
    log,
  });
  let offlineAlertFor = null; // session id the "harness offline" push was sent for, during this silence

  sessions.on('alert', (a) => {
    log(`ALERT session ${a.sessionId}: restless for ${Math.round(a.restlessForSeconds)} s in a row`);
    push.send(restlessAlertMessage(a, sessions.rules));
  });

  const client = mqtt.connect(cfg.mqttUrl, {
    clientId: 'wot-dog-pi-' + Math.random().toString(16).slice(2, 10),
    reconnectPeriod: 2000,
  });
  client.on('connect', () => {
    log(`MQTT connected to ${cfg.mqttUrl}`);
    client.subscribe(cfg.mqttTopic, { qos: 0 }, (err) => {
      if (err) log('MQTT subscribe failed:', err.message);
      else log(`Subscribed to ${cfg.mqttTopic}`);
    });
  });
  client.on('reconnect', () => log('MQTT reconnecting…'));
  client.on('error', (err) => log('MQTT error:', err.message));

  client.on('message', (_topic, payload) => {
    const parsed = parseMessage(payload);
    if (!parsed.ok) {
      live.handleRejected();
      log(`Ignored bad message (${parsed.error}): ${payload.toString().slice(0, 120)}`);
      return;
    }
    const msg = parsed.msg;
    const wasOnline = live.online;
    offlineAlertFor = null;
    const r = live.handleMessage(msg);
    if (!wasOnline) sessions.gap();
    sessions.add({ at: live.lastMessageAt, state: r.state, activity: r.activity, seconds: msg.samples.length / msg.hz });
    if (r.state !== lastState) {
      log(`${msg.device}: ${r.state} (activity ${r.activity} mg)`);
      lastState = r.state;
    }
  });

  const watchdog = setInterval(() => {
    const wasOnline = live.online;
    live.checkWatchdog();
    if (wasOnline && !live.online) {
      log(`Device offline: no message for ${cfg.offlineAfterSeconds} s`);
      sessions.gap();
      lastState = null;
    }
    const session = sessions.live();
    const due = offlineAlertDue({
      session, online: live.online, lastMessageAt: live.lastMessageAt, now: now(),
      afterSeconds: cfg.offlineAlertSeconds, alreadySentFor: offlineAlertFor,
    });
    if (due) {
      offlineAlertFor = session.id;
      push.send(deviceOfflineMessage({ sessionId: session.id }, cfg.offlineAlertSeconds));
    }
  }, 1000);

  const server = createServer({ live, sessions, rules: sessions.rules, db, now, apiKey: cfg.apiKey }).listen(cfg.port, () => {
    log(`App on http://localhost:${server.address().port}`);
    if (!cfg.apiKey) log('WARNING: API_KEY is not set, so the API is open to anyone who can reach it. Set it in .env before using a tunnel.');
  });

  const stop = () =>
    new Promise((done) => {
      clearInterval(watchdog);
      push.stop();
      sessions.flush();
      server.closeAllConnections?.();
      server.close(() => client.end(true, () => { db.close(); done(); }));
    });

  return { live, sessions, db, push, client, server, stop };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const app = start();
  const shutdown = () => app.stop().then(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
