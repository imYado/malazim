// /api/auth — GET: who is logged in. POST { action: 'login' | 'signup' | 'logout' | 'password', ... }
import { sql } from './_lib/db.js';
import { randomInt, createHash } from 'node:crypto';
import { handler, send, hashPassword, checkPassword, startSession, endSession, sessionUser, publicUser, newId } from './_lib/core.js';
import { sendSms, smsReady } from './_lib/sms.js';
import { fieldsError, normUser, normPhone, normEmail, normName, avatarOk, pwOk, nameError, usernameError } from '../src/account-rules.js';

const codeHash = (c) => createHash('sha256').update('mz-reset:' + c).digest('hex');
// Is this phone number free? (not on any account, deleted ones included, and not reserved by someone else)
async function phoneTaken(ph, myId) {
  const a = await sql`select id from users where phone = ${ph} and id <> ${myId || ''} limit 1`;
  if (a.length) return true;
  const r = await sql`select user_id from reserved_phones where phone = ${ph} and until > now() limit 1`;
  return r.length > 0 && r[0].user_id !== myId;
}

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
    const back = !!acc.deactivated_at; // logging in within 60 days brings a deleted account back
    await sql`update users set failed = 0, locked_until = null, deactivated_at = null where id = ${acc.id}`;
    await startSession(req, res, acc.id);
    return send(res, 200, { user: publicUser(acc), reactivated: back });
  }

  if (b.action === 'signup') {
    const err = fieldsError(b, false); if (err) return send(res, 400, { error: err });
    if (await phoneTaken(normPhone(b.phone))) return send(res, 409, { error: 'An account already uses this phone number.' });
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

  if (b.action === 'account') { // change name, username or phone
    const me = await sessionUser(req);
    if (!me) return send(res, 401, { error: 'Log in first.' });
    const ne = nameError(b.firstName, b.lastName, me.role === 'teacher'); if (ne) return send(res, 400, { error: ne });
    const ue = usernameError(b.username, me.role === 'admin'); if (ue) return send(res, 400, { error: ue });
    const u = normUser(b.username); const ph = normPhone(b.phone);
    if (!ph) return send(res, 400, { error: 'Enter an Iraqi mobile number, e.g. 07XX XXX XXXX.' });
    if (u !== me.username && (await sql`select 1 from users where username = ${u}`).length) return send(res, 409, { error: 'That username is taken.' });
    if (ph !== me.phone) {
      if (await phoneTaken(ph, me.id)) return send(res, 409, { error: 'An account already uses this phone number.' });
      await sql`insert into reserved_phones (phone, user_id, until) values (${me.phone}, ${me.id}, now() + interval '60 days') on conflict (phone) do update set user_id = excluded.user_id, until = excluded.until`;
      await sql`delete from reserved_phones where phone = ${ph}`;
    }
    const rows = await sql`update users set first_name = ${normName(b.firstName)}, last_name = ${normName(b.lastName)}, username = ${u}, phone = ${ph} where id = ${me.id} returning *`;
    return send(res, 200, { user: publicUser(rows[0]) });
  }

  if (b.action === 'deactivate') { // "delete account": hidden now, gone for good after 60 days without a login
    const me = await sessionUser(req);
    if (!me) return send(res, 401, { error: 'Log in first.' });
    if (!checkPassword(b.password, me.pw)) return send(res, 400, { error: 'Your password is wrong.' });
    if (me.role === 'admin' && (await sql`select count(*)::int as n from users where role = 'admin' and deactivated_at is null`)[0].n <= 1) return send(res, 400, { error: 'You are the only admin. Make another admin first.' });
    await sql`update users set deactivated_at = now() where id = ${me.id}`;
    await sql`delete from sessions where user_id = ${me.id}`;
    await endSession(req, res);
    return send(res, 200, { user: null });
  }

  if (b.action === 'forgot') { // text a 6-digit code to the account's phone
    const ph = normPhone(b.phone);
    if (!ph) return send(res, 400, { error: 'Enter an Iraqi mobile number, e.g. 07XX XXX XXXX.' });
    if (!smsReady()) return send(res, 503, { error: 'Text messages are not set up yet. Please contact the academy to reset your password.' });
    let id = (await sql`select id from users where phone = ${ph} limit 1`)[0];
    if (!id) id = (await sql`select user_id as id from reserved_phones where phone = ${ph} and until > now() limit 1`)[0];
    const ok = { ok: true }; // same answer either way, so nobody can test which numbers have accounts
    if (!id) return send(res, 200, ok);
    const recent = await sql`select count(*)::int as n from reset_codes where phone = ${ph} and created_at > now() - interval '1 hour'`;
    if (recent[0].n >= 3) return send(res, 429, { error: 'Too many codes. Please wait an hour and try again.' });
    const code = String(randomInt(0, 1000000)).padStart(6, '0');
    await sql`insert into reset_codes (user_id, phone, code_hash, expires_at) values (${id.id}, ${ph}, ${codeHash(code)}, now() + interval '10 minutes')`;
    await sendSms(ph, `Malazim code: ${code}. It works for 10 minutes. Don't share it with anyone.`);
    return send(res, 200, ok);
  }

  if (b.action === 'reset') {
    const ph = normPhone(b.phone); const code = String(b.code || '').replace(/\D/g, '');
    if (!pwOk(b.password)) return send(res, 400, { error: 'The new password does not meet all the requirements yet.' });
    const rows = await sql`select * from reset_codes where phone = ${ph} and expires_at > now() order by id desc limit 1`;
    const r = rows[0];
    if (!r || r.tries >= 5) return send(res, 400, { error: 'That code has expired. Ask for a new one.' });
    if (r.code_hash !== codeHash(code)) { await sql`update reset_codes set tries = tries + 1 where id = ${r.id}`; return send(res, 400, { error: 'Wrong code. Check the text message and try again.' }); }
    await sql`delete from reset_codes where user_id = ${r.user_id}`;
    const u = await sql`update users set pw = ${hashPassword(b.password)}, failed = 0, locked_until = null, deactivated_at = null where id = ${r.user_id} returning *`;
    if (!u.length) return send(res, 400, { error: 'That account no longer exists.' });
    await sql`delete from sessions where user_id = ${r.user_id}`;
    await startSession(req, res, r.user_id);
    return send(res, 200, { user: publicUser(u[0]) });
  }

  return send(res, 400, { error: 'Unknown action.' });
});
