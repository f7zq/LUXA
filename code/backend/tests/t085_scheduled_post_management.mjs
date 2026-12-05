// Scheduled post management: private author-only listing and cancellation of future posts.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
const [a, b] = await addUsers(db, 2);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode,created_at) values
  ('${a}','sched_a','آية',1998,true,false,now()-interval '30 days'),('${b}','sched_b','بلال',1999,true,false,now()-interval '30 days')`);
await db.query(`insert into app.rules_accept(user_id) values('${a}'),('${b}')`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const post = await call(a, `select api.post_create('scheduled privately', null, null, null, now()+interval '2 hours') r`);
const mine = await call(a, `select api.my_scheduled_posts() r`);
const theirs = await call(b, `select api.my_scheduled_posts() r`);
ok(mine.items.some((x) => x.id === post.id), 'author sees own scheduled post');
ok(!theirs.items.some((x) => x.id === post.id), 'another member cannot see scheduled post');
ok(await err(b, `select api.scheduled_post_cancel(${post.id})`) !== null, 'another member cannot cancel it');
await call(a, `select api.scheduled_post_cancel(${post.id})`);
const after = await call(a, `select api.my_scheduled_posts() r`);
ok(!after.items.some((x) => x.id === post.id), 'author cancellation removes scheduled post');
ok(await err(a, `select api.scheduled_post_cancel(${post.id})`) !== null, 'already cancelled post cannot be cancelled twice');
ok(await err('', `select api.my_scheduled_posts()`) !== null, 'anonymous listing is refused');
console.log(t.done());
process.exit(t.fail ? 1 : 0);
