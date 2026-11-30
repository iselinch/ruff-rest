// Push notifications to the owner's phone through Expo's push service (docs/api.md, "Push notifications
// the Pi sends"). Tokens come from POST /api/push/subscribe and live in the push_subscriptions table.
// Text describes restlessness or the harness, never the dog's feelings.
import Expo from 'expo-server-sdk';

export const isPushToken = (token) => typeof token === 'string' && Expo.isExpoPushToken(token);

const duration = (seconds) => {
  if (seconds >= 60) {
    const m = Math.round(seconds / 60);
    return `${m} minute${m === 1 ? '' : 's'}`;
  }
  const s = Math.round(seconds);
  return `${s} second${s === 1 ? '' : 's'}`;
};

/** The alert rule fired: restless for K seconds in a row. */
export function restlessAlertMessage({ sessionId }, rules) {
  return {
    title: `Restless for ${duration(rules.alertAfterSeconds)}`,
    body: 'Tap to see the live view.',
    data: { type: 'restless_alert', sessionId },
  };
}

/** No data from the harness for a while during a session. */
export function deviceOfflineMessage({ sessionId }, afterSeconds) {
  return {
    title: 'Harness offline',
    body: `No data from the harness for ${duration(afterSeconds)}.`,
    data: { type: 'device_offline', sessionId },
  };
}

/**
 * Should the "harness offline" push go out now? Once per silence, and only while a session runs.
 * The silence counts from the last message, or from the session start if that is later.
 */
export function offlineAlertDue({ session, online, lastMessageAt, now, afterSeconds, alreadySentFor }) {
  if (!session || online || alreadySentFor === session.id) return false;
  const since = Math.max(lastMessageAt ?? 0, session.startedAt);
  return now - since >= afterSeconds * 1000;
}

/**
 * Sends a message to every stored token. Never throws: a failed push is logged, and the app carries on.
 * Expo answers with a ticket per message, and later with a receipt. A token that Expo says is no longer
 * registered (app uninstalled, notifications turned off) is removed, in either step.
 */
export class PushSender {
  constructor({ db, client, log = console.log, receiptDelayMs = 15 * 60 * 1000 }) {
    this.db = db;
    this.client = client;
    this.log = log;
    this.receiptDelayMs = receiptDelayMs;
    this.pending = new Map(); // receipt id -> token
    this.timer = null;
  }

  async send({ title, body, data }) {
    const tokens = this.db.pushTokens();
    if (tokens.length === 0) {
      this.log(`Push skipped (no phone registered): ${title}`);
      return { sent: 0, failed: 0 };
    }
    const messages = tokens.map((to) => ({ to, title, body, data, sound: 'default', priority: 'high' }));
    let sent = 0;
    let failed = 0;
    for (const chunk of this.client.chunkPushNotifications(messages)) {
      let tickets;
      try {
        tickets = await this.client.sendPushNotificationsAsync(chunk);
      } catch (err) {
        this.log(`Push failed (${err.message}): ${title}`);
        failed += chunk.length;
        continue;
      }
      tickets.forEach((ticket, i) => {
        const token = chunk[i].to;
        if (ticket.status === 'ok') {
          sent += 1;
          this.pending.set(ticket.id, token);
        } else {
          failed += 1;
          this.#handleError(token, ticket);
        }
      });
    }
    this.log(`Push "${title}" sent to ${sent} phone(s)${failed ? `, ${failed} failed` : ''}`);
    if (this.pending.size > 0 && !this.timer) {
      this.timer = setTimeout(() => {
        this.timer = null;
        this.checkReceipts();
      }, this.receiptDelayMs);
      this.timer.unref?.();
    }
    return { sent, failed };
  }

  /** Ask Expo how the sent messages went. Runs by itself 15 min after sending. */
  async checkReceipts() {
    const ids = [...this.pending.keys()];
    for (const chunk of this.client.chunkPushNotificationReceiptIds(ids)) {
      let receipts;
      try {
        receipts = await this.client.getPushNotificationReceiptsAsync(chunk);
      } catch (err) {
        this.log(`Push receipts failed: ${err.message}`);
        continue; // keep them pending; the next send schedules another check
      }
      for (const id of chunk) {
        const receipt = receipts[id];
        if (!receipt) continue; // not ready yet
        const token = this.pending.get(id);
        this.pending.delete(id);
        if (receipt.status === 'error') this.#handleError(token, receipt);
      }
    }
  }

  #handleError(token, { message, details }) {
    if (details?.error === 'DeviceNotRegistered') {
      this.db.removePushToken(token);
      this.log(`Removed a push token that is no longer registered`);
    } else {
      this.log(`Push error ${details?.error ?? ''}: ${message}`);
    }
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
  }
}
