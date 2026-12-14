// Shared server helpers: password hashing, sessions, request/response helpers.
import { pbkdf2Sync, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { sql, ensure } from './db.js';

const ITER = 210000;
const COOKIE = 'mz_session';
const DAYS = 30;

export function hashPassword(pw) {
  const salt = randomBytes(16);
  return `pbkdf2:${ITER}:${salt.toString('base64')}:${pbkdf2Sync(pw, salt, ITER, 32, 'sha256').toString('base64')}`;
}
const DUMMY = 'pbkdf2:210000:AAAAAAAAAAAAAAAAAAAAAA==:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
export function checkPassword(pw, stored) {
  const [kind, iter, salt, hash] = String(stored || DUMMY).split(':');
  if (kind !== 'pbkdf2' || !hash) return false;
  const want = Buffer.from(hash, 'base64');
  const got = pbkdf2Sync(String(pw || ''), Buffer.from(salt, 'base64'), Math.min(Number(iter) || ITER, 1000000), want.length || 32, 'sha256');
  return want.length === got.length && timingSafeEqual(want, got) && !!stored;
}

const tokenHash = (t) => createHash('sha256').update(t).digest('hex');
export const newId = () => 'u' + randomBytes(9).toString('base64url');

export const publicUser = (u) => u && ({ id: u.id, firstName: u.first_name || '', lastName: u.last_name || '', avatar: u.avatar || '', username: u.username, phone: u.phone, email: u.email || '', role: u.role, profile: u.profile || null, deactivatedAt: u.deactivated_at || null, createdBy: u.created_by || '', createdAt: u.created_at });

function cookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((p) => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
const secure = (req) => (req.headers['x-forwarded-proto'] || '').includes('https') || process.env.VERCEL === '1';
function setCookie(res, req, value, maxAge) {
  res.setHeader('Set-Cookie', `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure(req) ? '; Secure' : ''}`);
}

export async function startSession(req, res, userId) {
  const token = randomBytes(32).toString('base64url');
  await sql`insert into sessions (token, user_id, expires_at) values (${tokenHash(token)}, ${userId}, now() + ${DAYS + ' days'}::interval)`;
  await sql`delete from sessions where expires_at < now()`;
  setCookie(res, req, token, DAYS * 86400);
}
export async function endSession(req, res) {
  const t = cookies(req)[COOKIE];
  if (t) await sql`delete from sessions where token = ${tokenHash(t)}`;
  setCookie(res, req, '', 0);
}
export async function sessionUser(req) {
  const t = cookies(req)[COOKIE];
  if (!t) return null;
  const rows = await sql`select u.* from sessions s join users u on u.id = s.user_id where s.token = ${tokenHash(t)} and s.expires_at > now() and u.deactivated_at is null`;
  return rows[0] || null;
}

// Wraps a handler: JSON only, tables ready, errors turned into tidy JSON.
export function handler(fn) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      if (req.method !== 'GET' && !String(req.headers['content-type'] || '').includes('application/json')) return send(res, 415, { error: 'Send JSON.' });
      await ensure();
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body || '{}'); } catch (e) { body = {}; } }
      await fn(req, res, body || {});
    } catch (e) {
      if (e.code === 'NODB') return send(res, 503, { error: 'The database is not connected yet.' });
      if (e.code === '23505') return send(res, 409, { error: /phone/.test(e.detail || e.constraint || '') ? 'An account already uses this phone number.' : /email/.test(e.detail || e.constraint || '') ? 'An account already uses this email.' : 'That username is taken.' });
      console.error(e);
      return send(res, 500, { error: 'Something went wrong. Please try again.' });
    }
  };
}
export function send(res, status, data) { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)); }
