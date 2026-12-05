// Canned replies and claiming a report (148): the team keeps a short list of replies it actually sends, and the person
// working on a report can put his name on it so nobody else repeats the work.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, m] = await addUsers(db, 3);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${m}','mod_m','مشرف',1990,true)`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${m}','moderator',false)`);
await db.query(`insert into app.rules_accept(user_id) values('${a}'),('${b}')`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));

// a report to work on
const p = await call(a, `select api.post_create('spammy post body', null, null, null, null) r`);
await call(b, `select api.report_post(${p.id}, 'spam', 'looks like spam') r`);
const rep = { id: Number((await db.query(`select id from app.reports where target_id = '${p.id}' order by id desc limit 1`)).rows[0].id) };

// --- canned replies ---
ok((await err(m, `select api.admin_replies()`, 'aal1')) !== null, 'a moderator without aal2 cannot read replies');
ok((await err(a, `select api.admin_replies()`)) !== null, 'a member cannot read replies');
ok((await err(m, `select api.admin_reply_add('   ')`, 'aal2')) !== null, 'an empty reply is refused');
ok((await err(m, `select api.admin_reply_add(repeat('x',501))`, 'aal2')) !== null, 'an over-long reply is refused');
const add = await call(m, `select api.admin_reply_add('تم حذف المحتوى لمخالفته قواعد المجتمع.') r`, 'aal2');
ok(typeof add.id === 'number', 'a reply is added', JSON.stringify(add));
let list = await call(m, `select api.admin_replies() r`, 'aal2');
ok(list.length === 1 && list[0].body.includes('تم حذف المحتوى'), 'the reply is listed with its body');
ok(list[0].by === 'مشرف', 'the reply names who wrote it');
await call(m, `select api.admin_reply_del(${add.id}) r`, 'aal2');
list = await call(m, `select api.admin_replies() r`, 'aal2');
ok(list.length === 0, 'a reply is deleted');

// --- claiming a report ---
let inbox = await call(m, `select api.admin_reports('all') r`, 'aal2');
ok(inbox.items.some((x) => x.id === rep.id && x.assigned_to === null && x.assigned_mine === false), 'a new report starts unassigned');
const cl = await call(m, `select api.admin_report_claim(${rep.id}, true) r`, 'aal2');
ok(cl.assigned_to === m, 'the claim puts my name on it');
inbox = await call(m, `select api.admin_reports('all') r`, 'aal2');
const row = inbox.items.find((x) => x.id === rep.id);
ok(row.assigned_mine === true && row.assigned_to === 'مشرف', 'the inbox shows it is mine');
ok((await err(a, `select api.admin_report_claim(${rep.id}, true)`)) !== null, 'a member cannot claim a report');
ok((await err(m, `select api.admin_report_claim(${rep.id}, true)`, 'aal1')) !== null, 'claiming needs aal2');
await call(m, `select api.admin_report_claim(${rep.id}, false) r`, 'aal2');
inbox = await call(m, `select api.admin_reports('all') r`, 'aal2');
ok(inbox.items.find((x) => x.id === rep.id).assigned_to === null, 'the claim is released');
ok((await err(m, `select api.admin_report_claim(999999, true)`, 'aal2')) !== null, 'an unknown report is refused');

// a closed report cannot be claimed
await call(m, `select api.admin_report_decide(${rep.id}, 'dismiss', null, null) r`, 'aal2');
ok((await err(m, `select api.admin_report_claim(${rep.id}, true)`, 'aal2')) !== null, 'a closed report cannot be claimed');

console.log(t.done());
process.exit(t.fail ? 1 : 0);
