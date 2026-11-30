// All settings come from environment variables (or a .env file next to package.json).
// Every threshold here is a PLACEHOLDER until it is tuned from labelled recordings of the dog.
try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* no .env is fine */ }

const num = (name, fallback) => {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number, got "${v}"`);
  return n;
};

export const config = {
  mqttUrl: process.env.MQTT_URL ?? 'mqtt://broker.hivemq.com:1883',
  mqttTopic: process.env.MQTT_TOPIC ?? 'ntnu-wot-dog/podengo-7k3q/collar/accel',
  port: num('PORT', 3000),
  // Classifier (HANDOFF 6.2.2): activity = std dev of |a| over this window; restless if above threshold.
  restlessThresholdMg: num('RESTLESS_THRESHOLD_MG', 60),
  windowSeconds: num('WINDOW_SECONDS', 2),
  // Device watchdog (HANDOFF 6.2.7)
  offlineAfterSeconds: num('OFFLINE_AFTER_SECONDS', 10),
  // How much history the live page gets when it first connects
  historySeconds: num('HISTORY_SECONDS', 300),
};
