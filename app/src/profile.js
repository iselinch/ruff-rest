// The dog's profile, as the owner fills it in on the phone (Profile screen, "Edit").
// One dog per Pi, so there is one profile. Pure checks here; storage is in db.js.

/** Longest text per field, so the cards on the phone stay readable. */
export const PROFILE_LIMITS = { name: 30, fullName: 60, breed: 40, motto: 120 };

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const invalid = (field, message) =>
  Object.assign(new Error(message), { status: 400, code: 'INVALID_PROFILE', field });

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value) {
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/**
 * Checks a profile sent by the app and returns it cleaned up (trimmed, empty optional fields as "").
 * Throws a 400 INVALID_PROFILE error naming the field that is wrong.
 * `today` is "YYYY-MM-DD", so a birthday in the future is refused.
 */
export function validateProfile(body, today) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid(null, 'The profile must be a JSON object');
  }
  const out = {};
  for (const [field, max] of Object.entries(PROFILE_LIMITS)) {
    const value = body[field] ?? '';
    if (typeof value !== 'string') throw invalid(field, `${field} must be text`);
    const trimmed = value.trim();
    if (trimmed.length > max) throw invalid(field, `${field} can be at most ${max} characters`);
    out[field] = trimmed;
  }
  if (out.name === '') throw invalid('name', 'name is required');

  const birthday = body.birthday ?? null;
  if (birthday !== null && birthday !== '') {
    if (typeof birthday !== 'string' || !isIsoDate(birthday)) {
      throw invalid('birthday', 'birthday must be a date written as YYYY-MM-DD');
    }
    if (birthday > today) throw invalid('birthday', 'birthday cannot be in the future');
  }
  out.birthday = birthday || null;
  return out;
}

/** Today's date as YYYY-MM-DD in the Pi's local time. */
export function localIsoDate(ms) {
  const d = new Date(ms);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
