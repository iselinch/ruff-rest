// Checks one MQTT payload against the fixed device contract (HANDOFF section 5).
// Returns { ok: true, msg } or { ok: false, error }.
export function parseMessage(payload) {
  let msg;
  try {
    msg = JSON.parse(payload.toString());
  } catch {
    return { ok: false, error: 'not JSON' };
  }
  if (msg === null || typeof msg !== 'object' || Array.isArray(msg)) return { ok: false, error: 'not an object' };
  if (typeof msg.device !== 'string' || !msg.device) return { ok: false, error: 'missing device' };
  if (typeof msg.source !== 'string') return { ok: false, error: 'missing source' };
  if (!Number.isFinite(msg.t0) || msg.t0 <= 0) return { ok: false, error: 'bad t0' };
  if (!Number.isFinite(msg.hz) || msg.hz <= 0 || msg.hz > 1000) return { ok: false, error: 'bad hz' };
  if (msg.unit !== 'mg') return { ok: false, error: `unit must be "mg", got ${JSON.stringify(msg.unit)}` };
  if (!Array.isArray(msg.samples) || msg.samples.length === 0) return { ok: false, error: 'no samples' };
  for (const s of msg.samples) {
    if (!Array.isArray(s) || s.length !== 3 || !s.every(Number.isFinite)) {
      return { ok: false, error: 'each sample must be [x, y, z] numbers' };
    }
  }
  return { ok: true, msg };
}
