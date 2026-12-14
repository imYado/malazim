// /api/users — admin only. GET: list. POST: create. PATCH { id, role? , password? }. DELETE { id }.
import { sql } from './_lib/db.js';
import { handler, send, hashPassword, sessionUser, publicUser, newId } from './_lib/core.js';
import { fieldsError, normName, normUser, normPhone, normEmail, pwOk, ROLES } from '../src/account-rules.js';

const isRole = (r) => ROLES.some(([k]) => k === r);

export default handler(async (req, res, b) => {
  const me = await sessionUser(req);
  if (!me) return send(res, 401, { error: 'Log in first.' });
  if (me.role !== 'admin') return send(res, 403, { error: 'Only an admin can do this.' });

  if (req.method === 'GET') {
    const rows = await sql`select * from users order by case role when 'admin' then 0 when 'teacher' then 1 else 2 end, username`;
    return send(res, 200, { users: rows.map(publicUser) });
  }
  if (req.method === 'POST') {
    const role = isRole(b.role) ? b.role : 'student';
    const err = fieldsError(b, true, role); if (err) return send(res, 400, { error: err });
    const ph = normPhone(b.phone);
    if ((await sql`select 1 from users where phone = ${ph}`).length || (await sql`select 1 from reserved_phones where phone = ${ph} and until > now()`).length) return send(res, 409, { error: 'An account already uses this phone number.' });
    const rows = await sql`insert into users (id, first_name, last_name, username, phone, email, role, pw, created_by) values (${newId()}, ${normName(b.firstName)}, ${normName(b.lastName)}, ${normUser(b.username)}, ${normPhone(b.phone)}, ${normEmail(b.email) || null}, ${role}, ${hashPassword(b.password)}, ${me.username}) returning *`;
    return send(res, 201, { user: publicUser(rows[0]) });
  }
  if (req.method === 'PATCH') {
    const id = String(b.id || '');
    if (b.role != null) {
      if (id === me.id) return send(res, 400, { error: 'You cannot change your own role.' });
      if (!isRole(b.role)) return send(res, 400, { error: 'Unknown role.' });
      await sql`update users set role = ${b.role} where id = ${id}`;
      await sql`delete from sessions where user_id = ${id}`; // they log in again with the new role
    }
    if (b.password != null) {
      if (!pwOk(b.password)) return send(res, 400, { error: 'The password does not meet all the requirements yet.' });
      await sql`update users set pw = ${hashPassword(b.password)}, failed = 0, locked_until = null where id = ${id}`;
      if (id !== me.id) await sql`delete from sessions where user_id = ${id}`;
    }
    return send(res, 200, { ok: true });
  }
  if (req.method === 'DELETE') {
    const id = String(b.id || '');
    if (id === me.id) return send(res, 400, { error: 'You cannot delete your own account.' });
    await sql`delete from users where id = ${id}`;
    return send(res, 200, { ok: true });
  }
  return send(res, 405, { error: 'Not allowed.' });
});
