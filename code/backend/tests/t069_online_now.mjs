// Online now (145): the members-facing «ناس مباشر» list — who is online, with a challenge or a follow.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, c, k] = await addUsers(db, 4);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode,created_at) values
  ('${a}','ann_a','آية',1998,true,false,now()-interval '30 days'),('${b}','bob_b','بلال',1999,true,false,now()-interval '30 days'),
  ('${c}','cid_c','سيد',1997,true,false,now()-interval '30 days'),('${k}','kid_k','كيدو',2018,true,true,now()-interval '30 days')`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));

// --- presence: a is online with b and a kid; c pinged 10 minutes ago ---
await call(a, `select api.presence_ping() r`);
await call(b, `select api.presence_ping() r`);
await call(k, `select api.presence_ping() r`);
await db.query(`insert into app.presence(user_id, at) values ('${c}', now() - interval '10 minutes')`);

const list = await call(a, `select api.online_now() r`);
const names = list.items.map((x) => x.person.username);
ok(names.includes('bob_b'), 'an online member shows');
ok(list.count === 1, 'the count matches the rows shown', String(list.count));
ok(typeof list.items[0].level === 'string' && list.items[0].level.length > 0, 'each row carries the member level');
ok('status_line' in list.items[0], 'each row carries the member status line');
ok(!names.includes('kid_k'), 'a kids-mode account never shows');
ok(!names.includes('cid_c'), 'a ping older than five minutes does not count');
ok(!names.includes('ann_a'), 'I am not on my own list');

// --- follow state comes from the server ---
ok(list.items.find((x) => x.person.username === 'bob_b').following === false, 'not following yet');
await call(a, `select api.follow_set('bob_b', true) r`);
const list2 = await call(a, `select api.online_now() r`);
const rowB = list2.items.find((x) => x.person.username === 'bob_b');
ok(rowB.following === true && rowB.mutual === false, 'one-way follow is marked');
await call(b, `select api.follow_set('ann_a', true) r`);
const list3 = await call(a, `select api.online_now() r`);
ok(list3.items.find((x) => x.person.username === 'bob_b').mutual === true, 'mutual follow is marked');

// --- an open duel between us is marked ---
await call(a, `select api.duel_send('bob_b', 3) r`);
const list4 = await call(a, `select api.online_now() r`);
ok(list4.items.find((x) => x.person.username === 'bob_b').duel_open === true, 'an open duel is marked');

// --- a kids account cannot open the list, and neither can an anonymous call ---
ok((await err(k, `select api.online_now()`)) !== null, 'kids mode cannot open the list');
ok((await err('', `select api.online_now()`)) !== null, 'anonymous cannot open the list');

console.log(t.done());
process.exit(t.fail ? 1 : 0);
