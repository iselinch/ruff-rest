import { EventEmitter } from 'node:events';
import { Classifier } from './classifier.js';

// Holds the current live state: the classifier output, device online/offline, and recent history.
// Emits 'update' with the snapshot whenever something changes.
export class LiveState extends EventEmitter {
  constructor({ thresholdMg, windowSeconds, offlineAfterSeconds, historySeconds, now = Date.now }) {
    super();
    this.classifier = new Classifier({ thresholdMg, windowSeconds });
    this.offlineAfterMs = offlineAfterSeconds * 1000;
    this.historySize = historySeconds;
    this.now = now;
    // [{ t, activity, state }] one per message. t is when the Pi received it, so the chart
    // still works if the device clock is wrong.
    this.history = [];
    this.current = null;
    this.device = null;
    this.source = null;
    this.lastMessageAt = null; // our clock, not the device's
    this.online = false;
    this.messages = 0;
    this.rejected = 0;
  }

  handleMessage(msg) {
    // A gap longer than the watchdog means stale samples; start the window fresh.
    if (!this.online) this.classifier.reset();
    const result = this.classifier.push(msg);
    this.current = result;
    this.device = msg.device;
    this.source = msg.source;
    this.lastMessageAt = this.now();
    this.online = true;
    this.messages += 1;
    this.history.push({ t: this.lastMessageAt, activity: result.activity, state: result.state });
    if (this.history.length > this.historySize) this.history.shift();
    this.emit('update', this.snapshot());
    return result;
  }

  handleRejected() {
    this.rejected += 1;
  }

  /** Call regularly (once a second). Marks the device offline after a silence. */
  checkWatchdog() {
    if (this.online && this.now() - this.lastMessageAt > this.offlineAfterMs) {
      this.online = false;
      this.emit('update', this.snapshot());
    }
  }

  snapshot() {
    return {
      online: this.online,
      device: this.device,
      source: this.source,
      lastMessageAt: this.lastMessageAt,
      state: this.online && this.current ? this.current.state : 'unknown',
      activity: this.current ? this.current.activity : null,
      warmingUp: this.current ? this.current.warmingUp : true,
      deviceTime: this.current ? this.current.t : null,
      thresholdMg: this.classifier.thresholdMg,
      messages: this.messages,
      rejected: this.rejected,
    };
  }
}
