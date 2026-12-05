// The whole surface at once, after every migration: no api function can be run by anon, every one can be run by
// authenticated, every app table has row security on, and neither anon nor authenticated has direct table access.
// t003 proves the same rule on the first two migrations; this one proves it still holds once all 39 are applied,
// which is what a new migration can quietly break.
import { makeDb, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker();
// 006b writes storage.objects policies, which only Supabase has; the harness has no storage schema, and that file
// carries no api function or app table, so it is the one file this sweep skips.
const files = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort();
const all = files.map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
t.ok('every migration loaded', all.length >= 38, all.length + ' files');

const fns = (await db.query(`select p.oid::regprocedure::text as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='api'`)).rows.map((r) => r.sig);
t.ok('api has functions to check', fns.length >= 60, fns.length + ' functions');
// The public reads, on purpose: a certificate check, a public profile and its medals, badges and style, the support
// page config, the word of the day, the hall of fame, and (from 050, for the XPay review) the pricing page and the
// contact block, and (from 078 to 124) the pre-login rate hit, the IP ban check, the visit counter, the site skin, the public pages and the ad state are all reachable without signing in. Everything else must
// refuse anon. A new name here has to be added deliberately, which is the point of the list.
const PUBLIC = ['certificate_verify', 'public_profile', 'support_config', 'profile_badges', 'word_of_day', 'profile_style', 'hall_of_fame', 'profile_medals', 'public_plans', 'public_contact', 'rate_hit', 'ip_ban_hit', 'visit', 'site_skin', 'public_page', 'ad_state'];
const name = (sig) => sig.slice(sig.indexOf('.') + 1, sig.indexOf('('));
let open = 0;
for (const sig of fns) {
  if (PUBLIC.includes(name(sig))) { t.ok(`anon may run the public read ${sig}`, await (async () => (await db.query(`select has_function_privilege('anon', '${sig}', 'execute') as ok`)).rows[0].ok)()); continue; }
  const q = (role) => db.query(`select has_function_privilege('${role}', '${sig}', 'execute') as ok`).then((r) => r.rows[0].ok);
  if (await q('anon')) { open++; t.ok(`anon cannot run ${sig}`, false); }
  t.ok(`authenticated can run ${sig}`, await q('authenticated'));
}
t.ok('no api function is open to anon', open === 0, open + ' open');

const tbls = (await db.query(`select c.relname, c.relrowsecurity rls from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app' and c.relkind='r'`)).rows;
t.ok('app has tables to check', tbls.length >= 30, tbls.length + ' tables');
for (const { relname, rls } of tbls) {
  t.ok(`app.${relname} has row security`, rls);
  for (const role of ['anon', 'authenticated']) {
    const s = (await db.query(`select has_table_privilege('${role}','app.${relname}','select') s`)).rows[0].s;
    if (s) t.ok(`${role} has no direct access to app.${relname}`, false);
  }
}

// the service key and any secret must never reach the browser bundle
const dist = new URL('../../phase1/dist/', import.meta.url);
if (fs.existsSync(dist)) {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(e.name + '/', dir)) : [new URL(e.name, dir)]));
  const files = walk(dist).filter((u) => /\.(js|css|html)$/.test(u.pathname));
  const hits = files.filter((u) => /service_role|SUPABASE_SERVICE|eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}/.test(fs.readFileSync(u, 'utf8')));
  t.ok('no service key in the built bundle', hits.length === 0, hits.map((u) => u.pathname).join(' '));
  t.ok('the bundle was actually read', files.length >= 5, files.length + ' files');
}
process.exit(t.done('t031'));
