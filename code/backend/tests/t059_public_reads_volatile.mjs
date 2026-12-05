// Every function the public calls writes a row into the rate-limit table, so it must not be declared STABLE: PostgREST
// runs a STABLE function in a read-only transaction and the DELETE inside app.public_rate then fails with 25006.
// That is how the public profile page broke for everyone (found on the preview, fixed in 065). This test reads the
// catalogue itself, so a new stable read that calls public_rate fails here instead of on the live site.
import { makeDb, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);

// Everything that writes, then everything that calls one of those, four levels deep: a STABLE function anywhere in
// that set cannot run through PostgREST, because the transaction it is given is read-only.
const rows = (await db.query(`
  with recursive writes as (
    select p.oid, p.proname, 1 as depth
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('api','app') and p.prosrc ~* '(insert into|delete from|update +app\\.|public_rate|rate_limit)'
    union
    select p.oid, p.proname, w.depth + 1
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    join writes w on p.prosrc ~* ('\\m' || w.proname || '\\M') and p.oid <> w.oid
    where n.nspname in ('api','app') and w.depth < 4
  )
  select n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as name
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'api' and p.provolatile = 's' and p.oid in (select oid from writes) order by 1`)).rows;
ok(rows.length === 0, 'no STABLE api function writes, directly or through another function, so none can fail inside the read-only transaction PostgREST uses', JSON.stringify(rows));

const live = (await db.query(`
  select p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'api' and p.proname in ('public_profile','profile_style','public_plans','public_contact') and p.provolatile <> 'v'`)).rows;
ok(live.length === 0, 'the four public reads that rate-limit are VOLATILE', JSON.stringify(live));

const rate = (await db.query(`select p.provolatile as v from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app' and p.proname='public_rate'`)).rows[0];
ok(rate?.v === 'v', 'app.public_rate itself is VOLATILE, since it deletes and inserts', JSON.stringify(rate));
t.done();
