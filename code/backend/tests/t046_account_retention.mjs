// Account retention (migration 051): closing keeps the data 30 days, the account stops working at once, the owner can
// restore inside the window or erase early, and the erasure runs when the window passes.
import { makeDb, addUsers, asUser, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [a, b, c] = await addUsers(db, 3);
const [owner, mod] = await addUsers(db, 2);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.roles(user_id,role) values('${mod}','moderator')`);
const attempt = async (uid, aal, sql) => { try { await as(uid, aal, () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, aal, sql) => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;
for (const [uid, u] of [[a, 'rt_a'], [b, 'rt_b'], [c, 'rt_c']]) await call(uid, 'aal1', `select api.complete_profile('${u}','اسم',1990,'EG','Cairo',false,'a1') r`);
await db.query(`insert into auth.sessions(user_id) values('${a}')`);

// closing schedules the erasure, it does not delete now
const closed = await call(a, 'aal1', `select api.delete_my_account('DELETE') r`);
ok(closed.closed === true && closed.days === 30, 'closing keeps the data 30 days', JSON.stringify(closed));
const row = (await db.query(`select extract(epoch from (purge_after - requested_at))::int secs, purged_at from app.account_closures where user_id='${a}'`)).rows[0];
ok(Math.round(row.secs / 86400) === 30 && row.purged_at === null, 'the erasure is 30 days out and nothing is purged yet', JSON.stringify(row));
ok((await db.query(`select count(*)::int n from auth.users where id='${a}'`)).rows[0].n === 1, 'the account still exists');
ok((await db.query(`select count(*)::int n from auth.sessions where user_id='${a}'`)).rows[0].n === 0, 'but its sessions are gone: it stops working at once');
ok((await call(a, 'aal1', `select api.me() r`)).closed === true, 'and it reads itself as closed');
ok((await call(a, 'aal1', `select api.closure_info() r`)).days === 30, 'the member is told the window');
ok((await attempt(a, 'aal1', `select api.delete_my_account('delete') r`)) === 'confirmation required', 'closing still needs the word');

// the panel sees the window, and only the owner restores or erases
const list = await call(owner, 'aal2', `select api.admin_closures() r`);
ok(list.length === 1 && list[0].username === 'rt_a' && list[0].purged === false, 'the owner sees the closed account', JSON.stringify(list.map((x) => x.username)));
ok((await attempt(mod, 'aal2', `select api.admin_restore_account('${a}') r`)) === 'forbidden', 'a moderator cannot restore');
ok((await attempt(owner, 'aal1', `select api.admin_restore_account('${a}') r`)) === 'second factor required', 'the owner needs the second factor');
const back = await call(owner, 'aal2', `select api.admin_restore_account('${a}') r`);
ok(back.closed === false && (await call(a, 'aal1', `select api.me() r`)).closed === false, 'restore brings the account back inside the window');

// erasing early, and the scheduled sweep when the window has passed
await call(b, 'aal1', `select api.delete_my_account('DELETE') r`);
const early = await attempt(owner, 'aal2', `select api.admin_purge_account('${b}') r`);
ok(early === null, 'the owner can erase before the window ends');
ok((await db.query(`select count(*)::int n from auth.users where id='${b}'`)).rows[0].n === 0, 'and the account is gone');
await call(c, 'aal1', `select api.delete_my_account('DELETE') r`);
await db.query(`update app.account_closures set purge_after = now() - interval '1 day' where user_id='${c}'`);
const purged = (await db.query(`select app.purge_due_closures() n`)).rows[0].n;
ok(purged === 1 && (await db.query(`select count(*)::int n from auth.users where id='${c}'`)).rows[0].n === 0, 'the sweep erases what passed its window', String(purged));
ok((await db.query(`select count(*)::int n from app.deletions`)).rows[0].n >= 2, 'each erasure is counted');
const trail = (await db.query(`select reason from app.mod_actions where reason like '%account closed%' or reason like '%restored%' or reason like '%erased before%' order by id`)).rows.map((r) => r.reason);
ok(trail.length === 5 && trail.filter((r) => r.includes('account closed')).length === 3 && trail.some((r) => r.includes('restored')) && trail.some((r) => r.includes('erased before')), 'closing, restoring and early erasing are all in the audit trail', JSON.stringify(trail));
t.done('t046');
