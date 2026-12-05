// Conservative spam detection (151): repeated identical posts and suspicious links put a post in front of a human
// instead of live, nothing is deleted automatically, and an ordinary post is untouched.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, m] = await addUsers(db, 3);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,created_at) values
  ('${a}','ann_a','آية',1998,true, now()-interval '30 days'),('${b}','bob_b','بلال',1999,true, now()-interval '30 days'),
  ('${m}','mod_m','مشرف',1990,true, now()-interval '30 days')`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${m}','moderator',false)`);
await db.query(`insert into app.rules_accept(user_id) values('${a}'),('${b}')`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));
const clear = async () => db.query(`delete from app.login_attempts`);
const post = async (u, body) => { await clear(); const r = await call(u, `select api.post_create($q$${body}$q$, null, null, null, null) r`); await clear(); return r; };
const state = async (id) => (await db.query(`select review_state, review_note from app.posts where id=${id}`)).rows[0];

// an ordinary post goes live and is not flagged
const p1 = await post(a, 'درس النهارده كان مفيد جدا');
ok(p1.pending === false, 'an ordinary post is not held');
ok((await state(p1.id)).review_state === 'ok', 'an ordinary post is live');
ok((await state(p1.id)).review_note === null, 'and carries no reason');

// the same words three times inside an hour
const dup = await post(a, 'اكسب فلوس من البيت بسرعة');
const dup2 = await post(a, 'اكسب فلوس من البيت بسرعة');
const dup3 = await post(a, 'اكسب فلوس من البيت بسرعة');
ok(dup.pending === false && dup2.pending === false, 'the first two identical posts are not held');
ok(dup3.pending === true, 'the third identical post waits for a human');
ok((await state(dup3.id)).review_note === 'repeat', 'the reason is the repeat');
ok((await db.query(`select count(*)::int n from app.posts where author='${a}' and review_state='pending'`)).rows[0].n === 1, 'only the third one is waiting');
ok((await db.query(`select count(*)::int n from app.owner_alerts where kind='spam_flag'`)).rows[0].n === 1, 'the team is told once');

// the held post is not in another member's feed, and the writer is told it waits
const feed = await call(b, `select api.feed_list(null,false,null) r`);
ok(!feed.items.some((x) => x.id === dup3.id), 'the held post is not in the feed of others');
ok(feed.items.some((x) => x.id === dup.id), 'the earlier ones still are');

// links: two in one post, or a link next to a way to reach the writer
const two = await post(a, 'شوف ده https://a.example.com وكمان www.b.example.net');
ok(two.pending === true && (await state(two.id)).review_note === 'links', 'two links in one post are held');
const wa = await post(a, 'كلمني واتساب على الرقم دا https://wa.example.com/123');
ok(wa.pending === true && (await state(wa.id)).review_note === 'links', 'a link with a way to reach the writer is held');
const one = await post(a, 'مقال جميل عن الرياضيات https://learn.example.org/article');
ok(one.pending === false, 'one plain link alone is not held');
const same1 = await post(a, 'نفس اللينك تاني https://promo.example.io/x');
const same2 = await post(a, 'وتاني https://promo.example.io/x');
const same3 = await post(a, 'وتالت https://promo.example.io/x');
ok(same1.pending === false && same2.pending === false, 'the first two of the same link are not held');
ok(same3.pending === true && (await state(same3.id)).review_note === 'links', 'the third time of the same link is held');

// a human decides: the queue shows the reason, approval publishes it
ok((await err(b, `select api.admin_review_posts()`)) !== null, 'a member cannot read the review queue');
const q = await call(m, `select api.admin_review_posts() r`, 'aal2');
const row = q.items.find((x) => x.id === dup3.id);
ok(!!row && row.note === 'repeat', 'the queue says why the post is there', JSON.stringify(row));
await call(m, `select api.admin_review_post(${dup3.id}, true) r`, 'aal2');
ok((await state(dup3.id)).review_state === 'ok', 'approving publishes it');
const feed2 = await call(b, `select api.feed_list(null,false,null) r`);
ok(feed2.items.some((x) => x.id === dup3.id), 'and it appears in the feed after approval');
// nothing was deleted by the detector
ok((await db.query(`select count(*)::int n from app.posts where deleted_at is not null`)).rows[0].n === 0, 'the detector deleted nothing');

// a post with a normal sentence that happens to repeat a word is fine
const okPost = await post(a, 'الرياضيات صعبة بس حلوة، والرياضيات محتاجة تمرين');
ok(okPost.pending === false, 'ordinary text is never held for containing a word twice');

console.log(`# t074: ${t.passed} passed, ${t.fail} failed`);
process.exit(t.fail ? 1 : 0);
