import mqtt from 'mqtt';
import { config } from './config.js';
import { parseMessage } from './message.js';
import { LiveState } from './live.js';
import { createServer } from './server.js';

const log = (...a) => console.log(new Date().toISOString(), ...a);

export function start(cfg = config) {
  const live = new LiveState(cfg);
  let lastState = null;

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
    const r = live.handleMessage(parsed.msg);
    if (r.state !== lastState) {
      log(`${parsed.msg.device}: ${r.state} (activity ${r.activity} mg)`);
      lastState = r.state;
    }
  });

  const watchdog = setInterval(() => {
    const wasOnline = live.online;
    live.checkWatchdog();
    if (wasOnline && !live.online) {
      log(`Device offline: no message for ${cfg.offlineAfterSeconds} s`);
      lastState = null;
    }
  }, 1000);

  const server = createServer(live).listen(cfg.port, () => {
    log(`Live page on http://localhost:${server.address().port}`);
  });

  const stop = () =>
    new Promise((resolve) => {
      clearInterval(watchdog);
      server.closeAllConnections?.();
      server.close(() => client.end(true, resolve));
    });

  return { live, client, server, stop };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const app = start();
  const shutdown = () => app.stop().then(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
