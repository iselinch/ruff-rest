import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { isIsoDate, localIsoDate, validateProfile } from '../src/profile.js';

const TODAY = '2026-12-04';
const MARTA = { name: 'Marta', fullName: 'Marta Fure', birthday: '2026-02-13', breed: 'Golden Retriever', motto: 'Hi' };

test('a full profile is accepted and trimmed', () => {
  assert.deepEqual(validateProfile({ ...MARTA, name: '  Marta ' }, TODAY), MARTA);
});

test('only the name is required; missing text becomes empty and a missing birthday null', () => {
  assert.deepEqual(validateProfile({ name: 'Marta' }, TODAY), { name: 'Marta', fullName: '', breed: '', motto: '', birthday: null });
  assert.equal(validateProfile({ name: 'Marta', birthday: '' }, TODAY).birthday, null);
});

test('a wrong profile is refused with the field that is wrong', () => {
  const field = (body) => {
    try { validateProfile(body, TODAY); } catch (e) { assert.equal(e.status, 400); assert.equal(e.code, 'INVALID_PROFILE'); return e.field; }
    return 'accepted';
  };
  assert.equal(field(null), null);
  assert.equal(field([]), null);
  assert.equal(field({}), 'name');
  assert.equal(field({ name: '   ' }), 'name');
  assert.equal(field({ name: 7 }), 'name');
  assert.equal(field({ name: 'x'.repeat(31) }), 'name');
  assert.equal(field({ name: 'Marta', motto: 'x'.repeat(121) }), 'motto');
  assert.equal(field({ name: 'Marta', birthday: '13.02.2026' }), 'birthday');
  assert.equal(field({ name: 'Marta', birthday: '2026-02-30' }), 'birthday');
  assert.equal(field({ name: 'Marta', birthday: '2026-12-05' }), 'birthday');
  assert.equal(field({ name: 'Marta', birthday: TODAY }), 'accepted');
});

test('isIsoDate knows real dates, localIsoDate writes one', () => {
  assert.equal(isIsoDate('2024-02-29'), true);
  assert.equal(isIsoDate('2026-02-29'), false);
  assert.equal(isIsoDate('2026-2-3'), false);
  assert.equal(localIsoDate(new Date(2026, 0, 5, 12).getTime()), '2026-01-05');
});

test('the profile is stored once and overwritten on the next save', () => {
  const db = openDb(':memory:');
  assert.equal(db.getProfile(), null);
  assert.deepEqual(db.saveProfile(MARTA, 1), { ...MARTA, updatedAt: 1 });
  db.saveProfile({ ...MARTA, breed: 'Podengo', birthday: null }, 2);
  assert.deepEqual(db.getProfile(), { ...MARTA, breed: 'Podengo', birthday: null, updatedAt: 2 });
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM dog_profile').get().n, 1);
  db.close();
});
