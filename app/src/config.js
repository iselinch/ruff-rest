// All settings come from environment variables (or a .env file next to package.json).
// Every threshold here is a PLACEHOLDER until it is tuned from labelled recordings of the dog.
import { DEFAULT_RULES as R } from './session.js';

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
  // Push (docs/api.md): "Harness offline" push after this long without data during a session.
  offlineAlertSeconds: num('OFFLINE_ALERT_SECONDS', 60),
  // Only needed if "enhanced push security" is turned on for the Expo project. Keep it in .env only.
  expoAccessToken: process.env.EXPO_ACCESS_TOKEN ?? '',
  // How much history the live page gets when it first connects
  historySeconds: num('HISTORY_SECONDS', 300),
  dbFile: process.env.DB_FILE ?? 'data/puppy.db',

  // Personal bests (src/milestones.js): sessions shorter than this never count, so a quick test tap is not a
  // "best". PLACEHOLDER chosen by the team, not from a source.
  milestoneMinSessionSeconds: num('MILESTONE_MIN_SESSION_SECONDS', 60),
  // Session rules (HANDOFF 6.2.3). PLACEHOLDERS until they come from a cited source.

  rules: {
    episodeMinSeconds: num('EPISODE_MIN_SECONDS', R.episodeMinSeconds), // N
    settleCalmSeconds: num('SETTLE_CALM_SECONDS', R.settleCalmSeconds), // M
    calmBreakSeconds: num('CALM_BREAK_SECONDS', R.calmBreakSeconds),
    alertAfterSeconds: num('ALERT_AFTER_SECONDS', R.alertAfterSeconds), // K
    alertCooldownSeconds: num('ALERT_COOLDOWN_SECONDS', R.alertCooldownSeconds),
    longerMaxSettleSeconds: num('TIP_LONGER_MAX_SETTLE_SECONDS', R.longerMaxSettleSeconds),
    longerMaxRestlessShare: num('TIP_LONGER_MAX_RESTLESS_SHARE', R.longerMaxRestlessShare),
    shorterMinRestlessShare: num('TIP_SHORTER_MIN_RESTLESS_SHARE', R.shorterMinRestlessShare),
    minDataShare: num('TIP_MIN_DATA_SHARE', R.minDataShare),
  },
};
