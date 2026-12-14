/* Account rules shared by the website and the server (api/). Keep this file free of browser or Node-only code. */
export const ROLES = [['student', 'Student'], ['teacher', 'Teacher'], ['admin', 'Admin']];
export const PW_RULES = [
  ['len', 'At least 8 characters', (p) => p.length >= 8],
  ['lower', 'A lowercase letter (a–z)', (p) => /[a-z]/.test(p)],
  ['upper', 'A capital letter (A–Z)', (p) => /[A-Z]/.test(p)],
  ['num', 'A number (0–9)', (p) => /[0-9]/.test(p)],
  ['sym', 'A symbol (e.g. ! @ # $ %)', (p) => /[^A-Za-z0-9\s]/.test(p)]
];
export const pwOk = (p) => typeof p === 'string' && p.length <= 200 && PW_RULES.every(([, , f]) => f(p));
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normUser(u) { return String(u || '').trim().replace(/^@+/, '').toLowerCase(); }
export function normPhone(p) {
  let d = String(p || '').replace(/[^\d]/g, '');
  if (d.startsWith('00964')) d = d.slice(5); else if (d.startsWith('964')) d = d.slice(3);
  if (d.length === 10 && d.startsWith('7')) d = '0' + d;
  return /^07\d{9}$/.test(d) ? d : '';
}
export const normEmail = (e) => String(e || '').trim().toLowerCase();

export function usernameError(u, byAdmin) {
  const n = normUser(u);
  if (!n) return 'Choose a username.';
  if (!/^[a-z0-9_.]+$/.test(n)) return 'Usernames can only use English letters, numbers, _ and .';
  if (!byAdmin && n.length < 4) return 'Usernames need at least 4 characters.';
  if (n.length > 24) return 'Usernames can be at most 24 characters.';
  return '';
}

export const normName = (n) => String(n || '').trim().replace(/\s+/g, ' ');
// Names are optional, except for teachers (students see them in class).
export function nameError(first, last, required) {
  const f = normName(first); const l = normName(last);
  if (required && !f) return 'Enter the first name (teachers need one).';
  if (required && !l) return 'Enter the last name (teachers need one).';
  const ok = (n) => n.length <= 30 && /^[\p{L}\p{M}][\p{L}\p{M} '\-]*$/u.test(n);
  if ((f && !ok(f)) || (l && !ok(l))) return 'Names can only use letters, spaces, - and \' (up to 30 characters).';
  return '';
}
// A profile picture is a small image data URL (made in the browser, about 128px).
export const avatarOk = (a) => a === '' || a == null || (typeof a === 'string' && a.length <= 90000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(a));

// Checks a new account's fields (not uniqueness). Returns an error message or ''.
export function fieldsError({ firstName, lastName, username, phone, email, password }, byAdmin, role) {
  const ne = nameError(firstName, lastName, role === 'teacher'); if (ne) return ne;
  const ue = usernameError(username, byAdmin); if (ue) return ue;
  if (!normPhone(phone)) return 'Enter an Iraqi mobile number, e.g. 07XX XXX XXXX.';
  const em = normEmail(email);
  if (em && (!EMAIL_RE.test(em) || em.length > 200)) return 'Enter a valid email address, or leave it empty.';
  if (password != null && !pwOk(password)) return 'The password does not meet all the requirements yet.';
  return '';
}
