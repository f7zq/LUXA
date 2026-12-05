// Shared test database: an in-memory Postgres with a stand-in for the Supabase auth schema, so migrations run the same way as on the real project.
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
export { checker } from '../../shared/checker.mjs';

/** Creates the database and applies the migrations twice (the second run proves they are safe to repeat). */
export async function makeDb(migrations) {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text, last_sign_in_at timestamptz);
create table auth.sessions(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, created_at timestamptz default now(), updated_at timestamptz default now(), user_agent text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('aal',nullif(current_setting('request.aal',true),''),'session_id',nullif(current_setting('request.sid',true),'')) $$;
create role anon; create role authenticated; create role service_role; create schema extensions; create extension pgcrypto with schema extensions;`);
  // The real project has pg_cron and pg_net; the test database has neither, so small stand-ins keep the scheduling migrations runnable.
  await db.exec(`create schema cron; create table cron.job(jobid serial primary key, jobname text, schedule text, command text);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job(jobname,schedule,command) values(n,s,c) returning jobid::bigint $$;
create function cron.unschedule(n text) returns boolean language sql as $$ delete from cron.job where jobname = n returning true $$;
create function cron.unschedule(n bigint) returns boolean language sql as $$ delete from cron.job where jobid = n returning true $$;
create schema net; create table net._http_response(id bigint primary key, status_code int, content text, error_msg text, timed_out boolean, created timestamptz default now());
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 1000) returns bigint language sql as $$ select 1::bigint $$;`);
  for (const f of migrations) {
    const sql = fs.readFileSync(new URL(`../migrations/${f}.sql`, import.meta.url), 'utf8').replace(/create extension if not exists pg_net;/g, '');
    await db.exec(sql);
    await db.exec(sql);
  }
  return db;
}
export const addUsers = async (db, n) => {
  const ids = [];
  for (let i = 0; i < n; i++) ids.push((await db.query(`insert into auth.users(email) values('u${i}@x.test') returning id`)).rows[0].id);
  return ids;
};
/** Runs fn as a signed-in user (or anonymous when id is empty) with the given assurance level. */
export const asUser = (db) => async (id, aal, fn) => {
  await db.exec(`set request.uid='${id || ''}'`);
  await db.exec(`set request.aal='${aal || ''}'`);
  await db.exec(id ? 'set role authenticated' : 'set role anon');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
/** Returns the error message a call throws, or null when it succeeds. */
export const thr = async (f) => { try { await f(); return null; } catch (e) { return e.message; } };
