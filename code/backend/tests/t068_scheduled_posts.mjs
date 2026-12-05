// Scheduled posts (144): a post or poll can be set to appear up to 30 days ahead; until its time it is invisible in
// every feed list, a repost cannot be scheduled, and nothing needs to run for it to appear when the time comes.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b] = await addUsers(db, 2);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode,created_at) values
  ('${a}','ann_a','آية',1998,true,false,now()-interval '30 days'),('${b}','bob_b','بلال',1999,true,false,now()-interval '30 days')`);
await db.query(`insert into app.rules_accept(user_id) values('${a}'),('${b}')`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));

// --- a post scheduled ahead is accepted but hidden from the feed ---
const sched = await call(a, `select api.post_create('See you tomorrow', null, null, null, now() + interval '1 hour') r`);
ok(sched && sched.id, 'a scheduled post is accepted');
const feedNow = await call(b, `select api.feed_list(null, false) r`);
ok(!feedNow.items.some((x) => x.id === sched.id), 'it is invisible to another member before its time');
const feedMine = await call(a, `select api.feed_list(null, false) r`);
ok(!feedMine.items.some((x) => x.id === sched.id), 'and even to its author before its time');

// --- bad times are refused ---
ok((await err(a, `select api.post_create('past', null, null, null, now() - interval '1 hour')`)) !== null, 'a time in the past is refused');
ok((await err(a, `select api.post_create('too soon', null, null, null, now() + interval '1 minute')`)) !== null, 'a time under 5 minutes ahead is refused');
ok((await err(a, `select api.post_create('too far', null, null, null, now() + interval '31 days')`)) !== null, 'a time over 30 days ahead is refused');

// --- a repost cannot be scheduled ---
const plain = await call(b, `select api.post_create('a plain post', null, null, null, null) r`);
ok((await err(a, `select api.post_create('re-share', null, null, ${plain.id}, now() + interval '1 hour')`)) !== null, 'a scheduled repost is refused');

// --- a poll can be scheduled ---
const psched = await call(a, `select api.post_create('poll later', array['Yes','No'], 24, null, now() + interval '2 hours') r`);
ok(psched && psched.id, 'a scheduled poll is accepted');

// --- anonymous is refused ---
ok((await err('', `select api.post_create('anon', null, null, null, now() + interval '1 hour')`)) !== null, 'anonymous cannot schedule');

// --- when its time comes it appears on its own ---
await db.query(`update app.posts set scheduled_for = now() - interval '1 second' where id = ${sched.id}`);
const feedAfter = await call(b, `select api.feed_list(null, false) r`);
ok(feedAfter.items.some((x) => x.id === sched.id), 'once its time passes it appears with nothing running');

console.log(t.done());
process.exit(t.fail ? 1 : 0);
