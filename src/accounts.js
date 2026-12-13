/* ---------------- Accounts (front-end demo store) ----------------
   Three kinds of account: student, teacher, admin.
   Account = { id, username, phone, email, role, pw: 'pbkdf2:<iterations>:<salt>:<hash>', createdBy, createdAt }
   - Students sign themselves up. Teachers and admins are made by an admin.
   - Username: letters, numbers, _ and . — at least 4 characters, unless an admin makes the account.
   - Phone: Iraqi mobile, stored as 07XXXXXXXXX. Email is optional.
   - Log in with the username, the phone number or the email, plus the password.
   Passwords are never stored, only a salted PBKDF2 hash.

   IMPORTANT: this demo keeps accounts in the browser (localStorage), so an account only exists on the device
   where it was made, and anyone can edit their own browser storage. Before launch, move this to a real backend
   (e.g. Supabase: auth + a profiles table with username, phone and role, and row-level security). See README.

   The first admin comes from build settings so personal details stay out of the public repository:
     VITE_ADMIN_USERNAME, VITE_ADMIN_PHONE, VITE_ADMIN_PASSWORD_HASH  (make the hash with: node scripts/hash-password.mjs) */

const KEY = 'malazim-accounts';
const SES = 'malazim-session';
const ITER = 100000;
export const ROLES = [['student', 'Student'], ['teacher', 'Teacher'], ['admin', 'Admin']];

const listeners = new Set();
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => fn(current()));

function read() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function write(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* storage full or blocked */ } emit(); }

// Seed the first admin from build settings (only if no account already uses that username).
(function seed() {
  const u = normUser(import.meta.env.VITE_ADMIN_USERNAME || '');
  const ph = normPhone(import.meta.env.VITE_ADMIN_PHONE || '');
  const pw = import.meta.env.VITE_ADMIN_PASSWORD_HASH || '';
  if (!u || !pw) return;
  const list = read();
  if (list.some((a) => a.username === u)) return;
  list.push({ id: 'admin-' + u, username: u, phone: ph || '', email: '', role: 'admin', pw, createdBy: 'setup', createdAt: new Date().toISOString() });
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
})();

export const all = () => read();
export const current = () => { let id = null; try { id = localStorage.getItem(SES); } catch (e) { /* ignore */ } return read().find((a) => a.id === id) || null; };

export function normUser(u) { return String(u || '').trim().replace(/^@+/, '').toLowerCase(); }
export function normPhone(p) {
  let d = String(p || '').replace(/[^\d]/g, '');
  if (d.startsWith('00964')) d = d.slice(5); else if (d.startsWith('964')) d = d.slice(3);
  if (d.length === 10 && d.startsWith('7')) d = '0' + d;
  return /^07\d{9}$/.test(d) ? d : '';
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ---------------- Password hashing (PBKDF2-SHA256, Web Crypto) ---------------- */
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function derive(pw, salt, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
}
export async function hashPassword(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2:${ITER}:${b64(salt)}:${b64(await derive(pw, salt, ITER))}`;
}
async function checkPassword(pw, stored) {
  const [kind, iter, salt, hash] = String(stored || '').split(':');
  if (kind !== 'pbkdf2') return false;
  const got = b64(await derive(pw, unb64(salt), Number(iter)));
  let diff = got.length ^ hash.length;
  for (let i = 0; i < Math.min(got.length, hash.length); i++) diff |= got.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

/* ---------------- Rules ---------------- */
export const PW_RULES = [
  ['len', 'At least 8 characters', (p) => p.length >= 8],
  ['lower', 'A lowercase letter (a–z)', (p) => /[a-z]/.test(p)],
  ['upper', 'A capital letter (A–Z)', (p) => /[A-Z]/.test(p)],
  ['num', 'A number (0–9)', (p) => /[0-9]/.test(p)],
  ['sym', 'A symbol (e.g. ! @ # $ %)', (p) => /[^A-Za-z0-9\s]/.test(p)]
];
export const pwOk = (p) => PW_RULES.every(([, , f]) => f(p));

export function usernameError(u, byAdmin) {
  const n = normUser(u);
  if (!n) return 'Choose a username.';
  if (!/^[a-z0-9_.]+$/.test(n)) return 'Usernames can only use English letters, numbers, _ and .';
  if (!byAdmin && n.length < 4) return 'Usernames need at least 4 characters.';
  if (n.length > 24) return 'Usernames can be at most 24 characters.';
  return '';
}

function checkNew({ username, phone, email, password }, byAdmin, exceptId) {
  const list = read().filter((a) => a.id !== exceptId);
  const ue = usernameError(username, byAdmin); if (ue) return ue;
  const u = normUser(username);
  if (list.some((a) => a.username === u)) return 'That username is taken.';
  const ph = normPhone(phone);
  if (!ph) return 'Enter an Iraqi mobile number, e.g. 07XX XXX XXXX.';
  if (list.some((a) => a.phone === ph)) return 'An account already uses this phone number.';
  const em = String(email || '').trim().toLowerCase();
  if (em && !EMAIL_RE.test(em)) return 'Enter a valid email address, or leave it empty.';
  if (em && list.some((a) => a.email === em)) return 'An account already uses this email.';
  if (password != null && !pwOk(password)) return 'The password does not meet all the requirements yet.';
  return '';
}

/* ---------------- Actions (each returns an error message, or '' on success) ---------------- */
export async function signUp(data) {
  const err = checkNew(data, false); if (err) return err;
  const acc = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), username: normUser(data.username), phone: normPhone(data.phone), email: String(data.email || '').trim().toLowerCase(), role: 'student', pw: await hashPassword(data.password), createdBy: 'self', createdAt: new Date().toISOString() };
  write(read().concat([acc]));
  try { localStorage.setItem(SES, acc.id); } catch (e) { /* ignore */ }
  emit();
  return '';
}

export async function createAccount(data, role) {
  const me = current();
  if (!me || me.role !== 'admin') return 'Only an admin can do this.';
  const err = checkNew(data, true); if (err) return err;
  const acc = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), username: normUser(data.username), phone: normPhone(data.phone), email: String(data.email || '').trim().toLowerCase(), role: ROLES.some(([r]) => r === role) ? role : 'student', pw: await hashPassword(data.password), createdBy: me.username, createdAt: new Date().toISOString() };
  write(read().concat([acc]));
  return '';
}

export async function logIn(id, password) {
  const raw = String(id || '').trim();
  const u = normUser(raw); const ph = normPhone(raw); const em = raw.toLowerCase();
  const acc = read().find((a) => a.username === u || (ph && a.phone === ph) || (em && a.email && a.email === em));
  // same message either way, so the form doesn't reveal which usernames exist
  if (!acc || !(await checkPassword(password, acc.pw))) return 'Wrong username, phone or password.';
  try { localStorage.setItem(SES, acc.id); } catch (e) { /* ignore */ }
  emit();
  return '';
}

export function logOut() { try { localStorage.removeItem(SES); } catch (e) { /* ignore */ } emit(); }

export async function changePassword(oldPw, newPw) {
  const me = current(); if (!me) return 'Log in first.';
  if (!(await checkPassword(oldPw, me.pw))) return 'Your current password is wrong.';
  if (!pwOk(newPw)) return 'The new password does not meet all the requirements yet.';
  const pw = await hashPassword(newPw);
  write(read().map((a) => (a.id === me.id ? Object.assign({}, a, { pw }) : a)));
  return '';
}

export async function adminSetPassword(id, newPw) {
  const me = current(); if (!me || me.role !== 'admin') return 'Only an admin can do this.';
  if (!pwOk(newPw)) return 'The password does not meet all the requirements yet.';
  const pw = await hashPassword(newPw);
  write(read().map((a) => (a.id === id ? Object.assign({}, a, { pw }) : a)));
  return '';
}

export function adminSetRole(id, role) {
  const me = current(); if (!me || me.role !== 'admin') return 'Only an admin can do this.';
  if (id === me.id) return 'You cannot change your own role.';
  write(read().map((a) => (a.id === id ? Object.assign({}, a, { role }) : a)));
  return '';
}

export function adminRemove(id) {
  const me = current(); if (!me || me.role !== 'admin') return 'Only an admin can do this.';
  if (id === me.id) return 'You cannot delete your own account.';
  write(read().filter((a) => a.id !== id));
  return '';
}
