import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { DEFAULT_RULES } from '../src/session.js';
import {
  PushSender, isPushToken, restlessAlertMessage, deviceOfflineMessage, offlineAlertDue,
} from '../src/push.js';

const TOKEN_A = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]';
const TOKEN_B = 'ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]';
const T0 = Date.UTC(2026, 10, 30, 10, 0, 0);

// Stands in for expo-server-sdk's Expo client. `tickets` and `receipts` decide what Expo "answers".
function fakeClient({ tickets = (msgs) => msgs.map((_, i) => ({ status: 'ok', id: `r${i}` })), receipts = {} } = {}) {
  const c = {
    sent: [],
    chunkPushNotifications: (msgs) => [msgs],
    chunkPushNotificationReceiptIds: (ids) => (ids.length ? [ids] : []),
    async sendPushNotificationsAsync(msgs) {
      c.sent.push(...msgs);
      return typeof tickets === 'function' ? tickets(msgs) : tickets;
    },
    async getPushNotificationReceiptsAsync() {
      return receipts;
    },
  };
  return c;
}

const quiet = () => {};

test('isPushToken accepts Expo push tokens only', () => {
  assert.equal(isPushToken(TOKEN_A), true);
  assert.equal(isPushToken('ExpoPushToken[abc]'), true);
  assert.equal(isPushToken('hello'), false);
  assert.equal(isPushToken(''), false);
  assert.equal(isPushToken(undefined), false);
  assert.equal(isPushToken(42), false);
});

test('notification text follows docs/api.md and names restlessness, not feelings', () => {
  assert.deepEqual(restlessAlertMessage({ sessionId: 12 }, DEFAULT_RULES), {
    title: 'Restless for 5 minutes',
    body: 'Tap to see the live view.',
    data: { type: 'restless_alert', sessionId: 12 },
  });
  assert.equal(restlessAlertMessage({ sessionId: 1 }, { alertAfterSeconds: 60 }).title, 'Restless for 1 minute');
  assert.equal(restlessAlertMessage({ sessionId: 1 }, { alertAfterSeconds: 20 }).title, 'Restless for 20 seconds');
  assert.deepEqual(deviceOfflineMessage({ sessionId: 12 }, 60), {
    title: 'Harness offline',
    body: 'No data from the harness for 1 minute.',
    data: { type: 'device_offline', sessionId: 12 },
  });
});

test('offline push is due once per silence, only during a session', () => {
  const session = { id: 3, startedAt: T0 };
  const base = { session, online: false, lastMessageAt: T0 + 10_000, afterSeconds: 60, alreadySentFor: null };
  assert.equal(offlineAlertDue({ ...base, now: T0 + 69_000 }), false);
  assert.equal(offlineAlertDue({ ...base, now: T0 + 70_000 }), true);
  assert.equal(offlineAlertDue({ ...base, now: T0 + 70_000, alreadySentFor: 3 }), false);
  assert.equal(offlineAlertDue({ ...base, now: T0 + 70_000, online: true }), false);
  assert.equal(offlineAlertDue({ ...base, now: T0 + 70_000, session: null }), false);
  // Harness silent since before "Leaving now": count from the session start
  assert.equal(offlineAlertDue({ ...base, lastMessageAt: T0 - 600_000, now: T0 + 59_000 }), false);
  assert.equal(offlineAlertDue({ ...base, lastMessageAt: null, now: T0 + 60_000 }), true);
});

test('push tokens are stored once and can be removed', () => {
  const db = openDb(':memory:');
  assert.deepEqual(db.addPushToken(TOKEN_A, 'android', T0), { created: true, token: TOKEN_A, createdAt: T0 });
  assert.deepEqual(db.addPushToken(TOKEN_A, 'android', T0 + 5000), { created: false, token: TOKEN_A, createdAt: T0 });
  db.addPushToken(TOKEN_B, null, T0 + 1000);
  assert.deepEqual(db.pushTokens(), [TOKEN_A, TOKEN_B]);
  assert.equal(db.removePushToken(TOKEN_A), true);
  assert.equal(db.removePushToken(TOKEN_A), false);
  assert.deepEqual(db.pushTokens(), [TOKEN_B]);
});

test('sends to every stored token, and does nothing without one', async () => {
  const db = openDb(':memory:');
  const client = fakeClient();
  const push = new PushSender({ db, client, log: quiet });
  assert.deepEqual(await push.send(restlessAlertMessage({ sessionId: 1 }, DEFAULT_RULES)), { sent: 0, failed: 0 });
  assert.equal(client.sent.length, 0);

  db.addPushToken(TOKEN_A, 'android', T0);
  db.addPushToken(TOKEN_B, 'android', T0);
  assert.deepEqual(await push.send(restlessAlertMessage({ sessionId: 1 }, DEFAULT_RULES)), { sent: 2, failed: 0 });
  assert.deepEqual(client.sent.map((m) => m.to), [TOKEN_A, TOKEN_B]);
  assert.equal(client.sent[0].title, 'Restless for 5 minutes');
  assert.deepEqual(client.sent[0].data, { type: 'restless_alert', sessionId: 1 });
  push.stop();
});

test('a token Expo no longer knows is removed (ticket and receipt)', async () => {
  const db = openDb(':memory:');
  db.addPushToken(TOKEN_A, 'android', T0);
  db.addPushToken(TOKEN_B, 'android', T0);
  const client = fakeClient({
    tickets: [
      { status: 'error', message: 'not registered', details: { error: 'DeviceNotRegistered' } },
      { status: 'ok', id: 'receipt-b' },
    ],
    receipts: { 'receipt-b': { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } } },
  });
  const push = new PushSender({ db, client, log: quiet });
  assert.deepEqual(await push.send(deviceOfflineMessage({ sessionId: 2 }, 60)), { sent: 1, failed: 1 });
  assert.deepEqual(db.pushTokens(), [TOKEN_B]); // A removed from the ticket
  await push.checkReceipts();
  assert.deepEqual(db.pushTokens(), []); // B removed from the receipt
  assert.equal(push.pending.size, 0);
  push.stop();
});

test('a network error is logged, not thrown, and other errors keep the token', async () => {
  const db = openDb(':memory:');
  db.addPushToken(TOKEN_A, 'android', T0);
  const logs = [];
  const client = fakeClient();
  client.sendPushNotificationsAsync = async () => { throw new Error('getaddrinfo ENOTFOUND exp.host'); };
  const push = new PushSender({ db, client, log: (m) => logs.push(m) });
  assert.deepEqual(await push.send(restlessAlertMessage({ sessionId: 1 }, DEFAULT_RULES)), { sent: 0, failed: 1 });
  assert.match(logs.join('\n'), /ENOTFOUND/);

  const push2 = new PushSender({
    db, log: quiet,
    client: fakeClient({ tickets: [{ status: 'error', message: 'too big', details: { error: 'MessageTooBig' } }] }),
  });
  await push2.send(restlessAlertMessage({ sessionId: 1 }, DEFAULT_RULES));
  assert.deepEqual(db.pushTokens(), [TOKEN_A]);
});
