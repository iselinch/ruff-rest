// Resting/restless classifier (HANDOFF 6.2.2).
//   |a| = sqrt(x² + y² + z²) per sample
//   activity = standard deviation of |a| over the last `windowSeconds` of samples
//   state = 'restless' if activity > threshold, else 'resting'
// The threshold (60 mg) is a placeholder and must be tuned from recordings of the dog.

export const magnitude = ([x, y, z]) => Math.sqrt(x * x + y * y + z * z);

export function stdDev(values) {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export class Classifier {
  constructor({ thresholdMg = 60, windowSeconds = 2 } = {}) {
    this.thresholdMg = thresholdMg;
    this.windowSeconds = windowSeconds;
    this.window = []; // recent |a| values, oldest first
  }

  /** Feed one device message; returns the state after it. */
  push(msg) {
    const windowSize = Math.max(2, Math.round(msg.hz * this.windowSeconds));
    for (const s of msg.samples) this.window.push(magnitude(s));
    if (this.window.length > windowSize) this.window.splice(0, this.window.length - windowSize);

    const activity = stdDev(this.window);
    return {
      t: msg.t0 + Math.round((msg.samples.length - 1) * 1000 / msg.hz), // time of the last sample
      activity: Math.round(activity * 10) / 10,
      state: activity > this.thresholdMg ? 'restless' : 'resting',
      samples: this.window.length,
      warmingUp: this.window.length < windowSize,
    };
  }

  reset() {
    this.window = [];
  }
}
