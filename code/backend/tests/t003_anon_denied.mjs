// Proves the sign-in rule without per-function guards: no api function can be run by anon or public, and every one can be run by authenticated.
import { makeDb, checker } from './harness.mjs';
const t = checker();
const db = await makeDb(['001_accounts', '002_security']);
const fns = (await db.query(`select p.oid::regprocedure::text as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='api'`)).rows.map((r) => r.sig);
t.ok('api has functions to check', fns.length >= 10, fns.length + ' functions');
for (const sig of fns) {
  const q = (role) => db.query(`select has_function_privilege('${role}', '${sig}', 'execute') as ok`).then((r) => r.rows[0].ok);
  t.ok(`anon cannot run ${sig}`, !(await q('anon')));
  t.ok(`authenticated can run ${sig}`, await q('authenticated'));
}
// every app table has row security on and no direct grant for anon or authenticated (all access goes through api functions)
const tbls = (await db.query(`select c.relname, c.relrowsecurity rls from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app' and c.relkind='r'`)).rows;
for (const { relname, rls } of tbls) {
  t.ok(`app.${relname} has row security`, rls);
  for (const role of ['anon', 'authenticated']) t.ok(`${role} has no direct access to app.${relname}`, !(await db.query(`select has_table_privilege('${role}','app.${relname}','select') s`)).rows[0].s);
}
process.exit(t.done('t003'));
