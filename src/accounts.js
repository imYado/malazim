/* ---------------- Accounts ----------------
   Three kinds of account: student, teacher, admin.
   - Students sign themselves up. Teachers and admins are made by an admin.
   - Username: letters, numbers, _ and . (at least 4 characters, unless an admin makes the account).
   - Phone: Iraqi mobile, stored as 07XXXXXXXXX. Email is optional.
   - Log in with the username, the phone number or the email, plus the password.

   Two back ends with the same functions:
   - 'api'   (VITE_ACCOUNTS=api, used on Vercel): the server in api/ keeps accounts in Neon Postgres,
             with hashed passwords and an httpOnly session cookie.
   - 'local' (default, used by the offline laptop file): accounts live in this browser's localStorage only,
             and the first admin comes from VITE_ADMIN_USERNAME / VITE_ADMIN_PHONE / VITE_ADMIN_PASSWORD_HASH. */
import { ROLES, PW_RULES, pwOk, normUser, normPhone, normEmail, normName, usernameError, fieldsError, avatarOk } from './account-rules.js';
export { ROLES, PW_RULES, pwOk, normUser, normPhone, usernameError };
export const MODE = import.meta.env.VITE_ACCOUNTS === 'api' ? 'api' : 'local';

const KEY = 'malazim-accounts';
const SES = 'malazim-session';
const ITER = 100000;

const listeners = new Set();
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => fn(current()));

function read() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function write(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* storage full or blocked */ } emit(); }

// Seed the first admin from build settings (only if no account already uses that username).
(function seed() {
  if (MODE !== 'local') return;
  const u = normUser(import.meta.env.VITE_ADMIN_USERNAME || '');
  const ph = normPhone(import.meta.env.VITE_ADMIN_PHONE || '');
  const pw = import.meta.env.VITE_ADMIN_PASSWORD_HASH || '';
  if (!u || !pw) return;
  const list = read();
  if (list.some((a) => a.username === u)) return;
  list.push({ id: 'admin-' + u, username: u, phone: ph || '', email: '', role: 'admin', pw, createdBy: 'setup', createdAt: new Date().toISOString() });
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
})();

const L_all = () => read();
const L_current = () => { let id = null; try { id = localStorage.getItem(SES); } catch (e) { /* ignore */ } return read().find((a) => a.id === id) || null; };


/* ---------------- Password hashing (PBKDF2-SHA256, Web Crypto) ---------------- */
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function derive(pw, salt, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
}
async function hashPassword(pw) {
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

function checkNew(data, byAdmin, role) {
  const err = fieldsError(data, byAdmin, role); if (err) return err;
  const list = read();
  if (list.some((a) => a.username === normUser(data.username))) return 'That username is taken.';
  if (list.some((a) => a.phone === normPhone(data.phone))) return 'An account already uses this phone number.';
  const em = normEmail(data.email);
  if (em && list.some((a) => a.email === em)) return 'An account already uses this email.';
  return '';
}

/* ---------------- Actions (each returns an error message, or '' on success) ---------------- */
async function L_signUp(data) {
  const err = checkNew(data, false); if (err) return err;
  const acc = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), firstName: normName(data.firstName), lastName: normName(data.lastName), username: normUser(data.username), phone: normPhone(data.phone), email: String(data.email || '').trim().toLowerCase(), role: 'student', pw: await hashPassword(data.password), createdBy: 'self', createdAt: new Date().toISOString() };
  write(read().concat([acc]));
  try { localStorage.setItem(SES, acc.id); } catch (e) { /* ignore */ }
  emit();
  return '';
}

async function L_createAccount(data, role) {
  const me = L_current();
  if (!me || me.role !== 'admin') return 'Only an admin can do this.';
  const err = checkNew(data, true, role); if (err) return err;
  const acc = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), firstName: normName(data.firstName), lastName: normName(data.lastName), username: normUser(data.username), phone: normPhone(data.phone), email: String(data.email || '').trim().toLowerCase(), role: ROLES.some(([r]) => r === role) ? role : 'student', pw: await hashPassword(data.password), createdBy: me.username, createdAt: new Date().toISOString() };
  write(read().concat([acc]));
  return '';
}

async function L_logIn(id, password) {
  const raw = String(id || '').trim();
  const u = normUser(raw); const ph = normPhone(raw); const em = raw.toLowerCase();
  const acc = read().find((a) => a.username === u || (ph && a.phone === ph) || (em && a.email && a.email === em));
  // same message either way, so the form doesn't reveal which usernames exist
  if (!acc || !(await checkPassword(password, acc.pw))) return 'Wrong username, phone or password.';
  try { localStorage.setItem(SES, acc.id); } catch (e) { /* ignore */ }
  emit();
  return '';
}

function L_logOut() { try { localStorage.removeItem(SES); } catch (e) { /* ignore */ } emit(); }

async function L_changePassword(oldPw, newPw) {
  const me = L_current(); if (!me) return 'Log in first.';
  if (!(await checkPassword(oldPw, me.pw))) return 'Your current password is wrong.';
  if (!pwOk(newPw)) return 'The new password does not meet all the requirements yet.';
  const pw = await hashPassword(newPw);
  write(read().map((a) => (a.id === me.id ? Object.assign({}, a, { pw }) : a)));
  return '';
}

async function L_adminSetPassword(id, newPw) {
  const me = L_current(); if (!me || me.role !== 'admin') return 'Only an admin can do this.';
  if (!pwOk(newPw)) return 'The password does not meet all the requirements yet.';
  const pw = await hashPassword(newPw);
  write(read().map((a) => (a.id === id ? Object.assign({}, a, { pw }) : a)));
  return '';
}

function L_adminSetRole(id, role) {
  const me = L_current(); if (!me || me.role !== 'admin') return 'Only an admin can do this.';
  if (id === me.id) return 'You cannot change your own role.';
  write(read().map((a) => (a.id === id ? Object.assign({}, a, { role }) : a)));
  return '';
}

function L_adminRemove(id) {
  const me = L_current(); if (!me || me.role !== 'admin') return 'Only an admin can do this.';
  if (id === me.id) return 'You cannot delete your own account.';
  write(read().filter((a) => a.id !== id));
  return '';
}

/* ---------------- Server back end (Neon via api/) ---------------- */
const cache = { me: null, users: [] };
async function call(path, method, body) {
  let r;
  try {
    r = await fetch(path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  } catch (e) { return { error: 'No connection. Check your internet and try again.' }; }
  let data = {};
  try { data = await r.json(); } catch (e) { /* empty */ }
  if (!r.ok) return { error: data.error || 'Something went wrong. Please try again.' };
  return data;
}
const setMe = (u) => { cache.me = u || null; emit(); };
if (MODE === 'api' && typeof window !== 'undefined') call('/api/auth', 'GET').then((d) => setMe(d.user));

const API = {
  async saveProfile(profile) { if (!cache.me) return ''; const d = await call('/api/auth', 'POST', { action: 'profile', profile }); if (!d.error) { cache.me = Object.assign({}, cache.me, { profile: d.profile }); } return d.error || ''; },
  async saveAvatar(avatar) { if (!cache.me) return 'Log in first.'; const d = await call('/api/auth', 'POST', { action: 'avatar', avatar: avatar || '' }); if (d.error) return d.error; setMe(Object.assign({}, cache.me, { avatar: d.avatar })); return ''; },
  current: () => cache.me,
  all: () => cache.users,
  async signUp(f) { const err = fieldsError(f, false); if (err) return err; const d = await call('/api/auth', 'POST', Object.assign({ action: 'signup' }, f)); if (d.error) return d.error; setMe(d.user); return ''; },
  async logIn(id, password) { const d = await call('/api/auth', 'POST', { action: 'login', id, password }); if (d.error) return d.error; setMe(d.user); return ''; },
  logOut() { call('/api/auth', 'POST', { action: 'logout' }).then(() => setMe(null)); },
  async changePassword(old, password) { if (!pwOk(password)) return 'The new password does not meet all the requirements yet.'; const d = await call('/api/auth', 'POST', { action: 'password', old, password }); return d.error || ''; },
  async createAccount(f, role) { const err = fieldsError(f, true, role); if (err) return err; const d = await call('/api/users', 'POST', Object.assign({ role }, f)); if (d.error) return d.error; await loadAll(); return ''; },
  async adminSetPassword(id, password) { const d = await call('/api/users', 'PATCH', { id, password }); return d.error || ''; },
  async adminSetRole(id, role) { const d = await call('/api/users', 'PATCH', { id, role }); if (!d.error) await loadAll(); return d.error || ''; },
  async adminRemove(id) { const d = await call('/api/users', 'DELETE', { id }); if (!d.error) await loadAll(); return d.error || ''; }
};
function L_saveProfile(profile) {
  const me = L_current(); if (!me) return '';
  write(read().map((a) => (a.id === me.id ? Object.assign({}, a, { profile }) : a)));
  return '';
}
function L_saveAvatar(avatar) {
  const me = L_current(); if (!me) return 'Log in first.';
  if (!avatarOk(avatar)) return 'That picture is too big. Try another one.';
  write(read().map((a) => (a.id === me.id ? Object.assign({}, a, { avatar: avatar || '' }) : a)));
  return '';
}
const LOCAL = { saveAvatar: L_saveAvatar, saveProfile: L_saveProfile, current: L_current, all: L_all, signUp: L_signUp, logIn: L_logIn, logOut: L_logOut, changePassword: L_changePassword, createAccount: L_createAccount, adminSetPassword: L_adminSetPassword, adminSetRole: L_adminSetRole, adminRemove: L_adminRemove };
const B = MODE === 'api' ? API : LOCAL;

export function current() { return B.current(); }
export function all() { return B.all(); }
export async function loadAll() {
  if (MODE !== 'api') return;
  const d = await call('/api/users', 'GET');
  if (!d.error) { cache.users = d.users; emit(); }
}
export const signUp = (f) => B.signUp(f);
export const logIn = (id, pw) => B.logIn(id, pw);
export const logOut = () => B.logOut();
export const changePassword = (o, n) => B.changePassword(o, n);
export const createAccount = (f, r) => B.createAccount(f, r);
export const adminSetPassword = (id, pw) => B.adminSetPassword(id, pw);
export const adminSetRole = (id, r) => Promise.resolve(B.adminSetRole(id, r));
export const adminRemove = (id) => Promise.resolve(B.adminRemove(id));
export const saveProfile = (p) => Promise.resolve(B.saveProfile(p));
export const saveAvatar = (a) => Promise.resolve(B.saveAvatar(a));
