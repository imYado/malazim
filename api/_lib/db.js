// Database access. Production: Neon over HTTP (DATABASE_URL is added by the Neon integration on Vercel).
import { neon } from '@neondatabase/serverless';

let run = null;
export function useSql(fn) { run = fn; ready = null; } // tests swap in a local Postgres
export function sql(strings, ...vals) {
  if (!run) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) { const e = new Error('DATABASE_URL is not set'); e.code = 'NODB'; throw e; }
    run = neon(url);
  }
  return run(strings, ...vals);
}

// Create tables on first use and add the first admin from server settings.
let ready = null;
export function ensure() {
  if (!ready) ready = (async () => {
    await sql`create table if not exists users (
      id text primary key,
      username text not null unique,
      phone text not null unique,
      email text unique,
      role text not null check (role in ('student','teacher','admin')),
      pw text not null,
      created_by text,
      created_at timestamptz not null default now(),
      failed int not null default 0,
      locked_until timestamptz
    )`;
    await sql`create table if not exists sessions (
      token text primary key,
      user_id text not null references users(id) on delete cascade,
      expires_at timestamptz not null
    )`;
    await sql`create index if not exists sessions_user on sessions(user_id)`;
    await sql`alter table users add column if not exists profile jsonb`;
    await sql`alter table users add column if not exists first_name text`;
    await sql`alter table users add column if not exists last_name text`;
    await sql`alter table users add column if not exists avatar text`;
    const u = String(process.env.ADMIN_USERNAME || '').trim().replace(/^@+/, '').toLowerCase();
    const ph = String(process.env.ADMIN_PHONE || '').trim();
    const pw = String(process.env.ADMIN_PASSWORD_HASH || '').trim();
    if (u && ph && pw) {
      await sql`insert into users (id, username, phone, role, pw, created_by) values (${'admin-' + u}, ${u}, ${ph}, 'admin', ${pw}, 'setup') on conflict do nothing`;
    }
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
