// The inactive-member list and the member file (139): staff only, at aal2, read only, nothing private in the answer.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, c, mod] = await addUsers(db, 4);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${c}','cat_c','كريم',1997,true),('${mod}','mod_m','مشرف',1990,true)`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${mod}','moderator',false)`);
const as = asUser(db);
const call = (u, sql, aal = 'aal2') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal2') => as(u, aal, () => thr(() => db.query(sql)));
await db.query(`update app.profiles set created_at = now() - interval '60 days' where id in ('${a}','${b}')`);
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${b}',(now() - interval '2 days')::date,1),('${a}',(now() - interval '40 days')::date,1)`);

ok((await err(a, `select api.admin_inactive_members(14)`, 'aal1')) !== null, 'a member cannot read the inactive list');
ok((await err('', `select api.admin_inactive_members(14)`)) !== null, 'anonymous cannot');
ok((await err(mod, `select api.admin_inactive_members(14)`, 'aal1')) !== null, 'staff at aal1 is refused');
const l = await call(mod, `select api.admin_inactive_members(14) r`);
const names = l.items.map((x) => x.username);
ok(names.includes('ann_a') && !names.includes('bob_b'), 'a member idle for 40 days is listed, one active 2 days ago is not');
ok(!names.includes('mod_m'), 'staff are never listed');
ok(l.items.find((x) => x.username === 'ann_a').days_idle >= 39, 'days idle is counted');
ok((await call(mod, `select api.admin_inactive_members(1) r`)).days === 3, 'the window is clamped to at least 3 days');
ok(!JSON.stringify(l).match(/@|email|phone|hash/i), 'no private field in the list');

ok((await err(a, `select api.admin_member_file('bob_b')`, 'aal1')) !== null, 'a member cannot read a member file');
ok((await err(mod, `select api.admin_member_file('bob_b')`, 'aal1')) !== null, 'staff at aal1 is refused');
ok((await err(mod, `select api.admin_member_file('nobody_x')`)) !== null, 'an unknown member is refused');
await db.query(`insert into app.mod_actions(actor,target_user,action,reason) values('${mod}','${b}','warn','spam link')`);
await db.query(`insert into app.reports(reporter,target_kind,target_id,target_user,reason) values('${c}','user','${b}','${b}','spam')`);
const f = await call(mod, `select api.admin_member_file('@Bob_B') r`);
ok(f.member.username === 'bob_b' && f.reports_against.total === 1 && f.reports_against.open === 1, 'the file counts reports against the member');
ok(f.actions.warn === 1 && f.recent_actions[0].reason === 'spam link' && f.recent_actions[0].by.username === 'mod_m', 'the file lists the actions with who took them');
ok(f.days_idle <= 3 && typeof f.standing === 'object', 'activity and standing are in the file');
ok(!JSON.stringify(f).match(/@[a-z]|email|phone|hash/i), 'no private field in the file');
const before = (await db.query(`select count(*)::int n from app.mod_actions`)).rows[0].n;
await call(mod, `select api.admin_member_file('bob_b') r`);
ok((await db.query(`select count(*)::int n from app.mod_actions`)).rows[0].n === before, 'reading a file writes nothing');
console.log('# t065 done');
