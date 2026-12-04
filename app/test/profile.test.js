import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { decodePhoto, isIsoDate, localIsoDate, validateProfile } from '../src/profile.js';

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
  assert.deepEqual(db.saveProfile(MARTA, 1), { ...MARTA, updatedAt: 1, photoUpdatedAt: null });
  db.saveProfile({ ...MARTA, breed: 'Podengo', birthday: null }, 2);
  assert.deepEqual(db.getProfile(), { ...MARTA, breed: 'Podengo', birthday: null, updatedAt: 2, photoUpdatedAt: null });
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM dog_profile').get().n, 1);
  db.close();
});

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);

test('a photo must be a JPEG or PNG that is what it says', () => {
  assert.deepEqual(decodePhoto({ type: 'image/jpeg', data: JPEG.toString('base64') }), { type: 'image/jpeg', data: JPEG });
  assert.equal(decodePhoto({ type: 'image/png', data: PNG.toString('base64') }).type, 'image/png');
  for (const body of [null, {}, { type: 'image/gif', data: 'R0lG' }, { type: 'image/jpeg' }, { type: 'image/png', data: JPEG.toString('base64') },
    { type: 'image/jpeg', data: Buffer.concat([JPEG, Buffer.alloc(8 * 1024 * 1024)]).toString('base64') }]) {
    assert.throws(() => decodePhoto(body), { status: 400, code: 'INVALID_PHOTO' });
  }
});

test('the photo is stored once, and the profile says when it changed', () => {
  const db = openDb(':memory:');
  assert.equal(db.getPhoto(), null);
  db.saveProfile(MARTA, 1);
  db.savePhoto({ type: 'image/jpeg', data: JPEG }, 5);
  db.savePhoto({ type: 'image/png', data: PNG }, 6);
  const photo = db.getPhoto();
  assert.equal(photo.type, 'image/png');
  assert.deepEqual(Buffer.from(photo.data), PNG);
  assert.equal(db.getProfile().photoUpdatedAt, 6);
  db.close();
});
