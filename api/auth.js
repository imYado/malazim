// /api/auth — GET: who is logged in. POST { action: 'login' | 'signup' | 'logout' | 'password', ... }
import { sql } from './_lib/db.js';
import { handler, send, hashPassword, checkPassword, startSession, endSession, sessionUser, publicUser, newId } from './_lib/core.js';
import { fieldsError, normUser, normPhone, normEmail, normName, avatarOk, pwOk } from '../src/account-rules.js';

const EXAM_IDS = ['IGCSE', 'IAS', 'IAL'];
const LOCK_AFTER = 10; const LOCK_MIN = 15;

export default handler(async (req, res, b) => {
  if (req.method === 'GET') return send(res, 200, { user: publicUser(await sessionUser(req)) });
  if (req.method !== 'POST') return send(res, 405, { error: 'Not allowed.' });

  if (b.action === 'login') {
    const raw = String(b.id || '').trim().slice(0, 200);
    const u = normUser(raw); const ph = normPhone(raw); const em = normEmail(raw);
    const rows = await sql`select * from users where username = ${u} or (${ph} <> '' and phone = ${ph}) or (${em} <> '' and email = ${em}) limit 1`;
    const acc = rows[0];
    if (acc && acc.locked_until && new Date(acc.locked_until) > new Date()) return send(res, 429, { error: `Too many tries. Please wait ${LOCK_MIN} minutes and try again.` });
    const ok = checkPassword(b.password, acc ? acc.pw : null);
    if (!acc || !ok) {
      if (acc) await sql`update users set failed = failed + 1, locked_until = case when failed + 1 >= ${LOCK_AFTER} then now() + ${LOCK_MIN + ' minutes'}::interval else null end where id = ${acc.id}`;
      return send(res, 401, { error: 'Wrong username, phone or password.' });
    }
    await sql`update users set failed = 0, locked_until = null where id = ${acc.id}`;
    await startSession(req, res, acc.id);
    return send(res, 200, { user: publicUser(acc) });
  }

  if (b.action === 'signup') {
    const err = fieldsError(b, false); if (err) return send(res, 400, { error: err });
    const id = newId();
    const rows = await sql`insert into users (id, first_name, last_name, username, phone, email, role, pw, created_by) values (${id}, ${normName(b.firstName)}, ${normName(b.lastName)}, ${normUser(b.username)}, ${normPhone(b.phone)}, ${normEmail(b.email) || null}, 'student', ${hashPassword(b.password)}, 'self') returning *`;
    await startSession(req, res, id);
    return send(res, 201, { user: publicUser(rows[0]) });
  }

  if (b.action === 'logout') { await endSession(req, res); return send(res, 200, { user: null }); }

  if (b.action === 'password') {
    const me = await sessionUser(req);
    if (!me) return send(res, 401, { error: 'Log in first.' });
    if (!checkPassword(b.old, me.pw)) return send(res, 400, { error: 'Your current password is wrong.' });
    if (!pwOk(b.password)) return send(res, 400, { error: 'The new password does not meet all the requirements yet.' });
    await sql`update users set pw = ${hashPassword(b.password)} where id = ${me.id}`;
    return send(res, 200, { ok: true });
  }

  if (b.action === 'profile') {
    const me = await sessionUser(req);
    if (!me) return send(res, 401, { error: 'Log in first.' });
    const p = b.profile || {};
    const grade = p.grade == null ? null : Number(p.grade);
    const exams = Array.isArray(p.exams) ? Array.from(new Set(p.exams.filter((e) => EXAM_IDS.includes(e)))) : [];
    if (grade !== null && !(grade >= 1 && grade <= 12)) return send(res, 400, { error: 'Choose a grade from the list.' });
    if (grade === null && !exams.length) return send(res, 400, { error: 'Choose your grade or at least one exam.' });
    const profile = { grade, exams };
    await sql`update users set profile = ${JSON.stringify(profile)}::jsonb where id = ${me.id}`;
    return send(res, 200, { profile });
  }

  if (b.action === 'avatar') {
    const me = await sessionUser(req);
    if (!me) return send(res, 401, { error: 'Log in first.' });
    if (!avatarOk(b.avatar)) return send(res, 400, { error: 'That picture is too big. Try another one.' });
    const avatar = b.avatar || '';
    await sql`update users set avatar = ${avatar || null} where id = ${me.id}`;
    return send(res, 200, { avatar });
  }

  return send(res, 400, { error: 'Unknown action.' });
});
