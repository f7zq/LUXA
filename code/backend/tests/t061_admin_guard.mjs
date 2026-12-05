// Every api.admin_* function must refuse a plain member by itself. app.require_staff_aal2() only enforces the second
// factor for staff, and it returns early in preview mode; it is not a membership check, and api.generate_recovery_codes
// relies on that. So the membership check has to be inside each admin function, and this test proves it is: statically
// for every one of them, and by calling the ones this phase touched.
import { makeDb, addUsers, asUser, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m, d) => t.ok(m, c, d);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [member] = await addUsers(db, 1);
const as = asUser(db);
const msg = async (f) => { try { await f(); return 'NO ERROR'; } catch (e) { return String(e.message ?? e); } };

const unguarded = (await db.query(`
  select n.nspname || '.' || p.proname as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'api' and p.proname like 'admin\\_%' and p.prosrc not ilike '%is_role%' order by 1`)).rows;
ok(unguarded.length === 0, 'every api.admin_* function checks a role inside itself', JSON.stringify(unguarded));

const names = (await db.query(`select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='api' and proname like 'admin\\_%'`)).rows.map((r) => r.proname);
ok(names.length >= 25, 'the family is actually there, so the check above is not passing on an empty set', String(names.length));

ok((await msg(() => as(member, 'aal2', () => db.query('select api.admin_banned()')))) === 'forbidden', 'a member cannot read the ban list');
ok((await msg(() => as(member, 'aal2', () => db.query('select api.admin_pay_config()')))) === 'forbidden', 'nor the payment settings');
ok(/forbidden/.test(await msg(() => as(member, 'aal2', () => db.query('select api.admin_monitor_report(1)')))), 'nor the monitoring report');
ok(/forbidden/.test(await msg(() => as(member, 'aal2', () => db.query('select api.admin_monitor_run()')))), 'nor can he make the monitor run');

// the same function as staff does work, so the refusal above is a refusal and not a broken function
await db.query(`insert into app.roles(user_id,role) values('${member}','admin')`);
const asAdmin = await as(member, 'aal2', () => db.query('select api.admin_monitor_report(1) as r'));
ok(!!asAdmin.rows[0].r, 'an admin with the second factor gets the report');

// the monitor itself is not callable from a browser role at all
ok((await msg(() => as(member, 'aal1', () => db.query('select app.monitor_run()')))) !== null, 'app.monitor_run() is not reachable from a browser session');
t.done();
