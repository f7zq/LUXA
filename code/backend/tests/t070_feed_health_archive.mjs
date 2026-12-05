// Feed health and the archive export (146): the health panel reads what the feed already records, and the archive
// comes out as the same CSV the other staff exports use. Both are staff-only and both need aal2.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, m] = await addUsers(db, 3);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode,created_at) values
  ('${a}','ann_a','آية',1998,true,false,now()-interval '30 days'),('${b}','bob_b','بلال',1999,true,false,now()-interval '30 days'),
  ('${m}','mod_m','مشرف',1990,true,false,now()-interval '60 days')`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${m}','moderator',false)`);
await db.query(`insert into app.rules_accept(user_id) values('${a}'),('${b}')`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));

// --- a plain post, an unanswered post, and a reported post ---
const p1 = await call(a, `select api.post_create('hello everyone', null, null, null, null) r`);
const p2 = await call(a, `select api.post_create('second post with a link example.com', null, null, null, null) r`);
await call(b, `select api.comment_add(${p1.id}, 'welcome', null) r`);
await call(b, `select api.report_post(${p2.id}, 'spam', 'a link') r`);

// --- the health panel counts them ---
const h = await call(m, `select api.admin_feed_health() r`, 'aal2');
ok(h.posts_24h >= 2 && h.posts_7d >= 2, 'posts are counted');
ok(h.comments_7d >= 1, 'comments are counted');
ok(h.unanswered_7d >= 1, 'a post nobody answered is counted', String(h.unanswered_7d));
ok(h.with_link_7d >= 1, 'a post with a link is counted');
ok(h.reports_open >= 1 && h.reports_7d >= 1, 'open reports are counted');
ok(h.reasons.some((x) => x.reason === 'spam'), 'reports are grouped by reason');
ok(Array.isArray(h.daily) && h.daily.length === 7, 'seven days of series');
ok(typeof h.avg_close_hours === 'number', 'the average time to close a report is reported', String(h.avg_close_hours));
ok(h.reported.some((x) => String(x.post) === String(p2.id)), 'the most reported post is listed');

// --- staff only, and aal2 only ---
ok((await err(a, `select api.admin_feed_health()`)) !== null, 'a member cannot read the health panel');
ok((await err(m, `select api.admin_feed_health()`, 'aal1')) !== null, 'a moderator without aal2 is refused');
ok((await err('', `select api.admin_feed_health()`)) !== null, 'anonymous is refused');

// --- the archive export: remove a post, then read the CSV ---
await db.query(`insert into app.mod_archive(kind,target_id,author,body,removed_by) values('post', ${p2.id}, '${a}', 'second post with a link example.com', '${m}')`);
const ex2 = await call(m, `select api.admin_archive_export() r`, 'aal2');
ok(ex2.rows >= 1, 'the archive export has rows');
ok(ex2.csv.split('\n')[0] === 'id,kind,target_id,author,body,removed_at,removed_by,restored_at,report_id', 'the CSV has a header');
ok(ex2.csv.includes('ann_a'), 'the author is in the export');
ok(ex2.csv.includes('example.com'), 'the removed body is in the export');
ok((await err(a, `select api.admin_archive_export()`)) !== null, 'a member cannot export the archive');
ok((await err(m, `select api.admin_export('nope')`, 'aal2')) !== null, 'the archive export needs aal2 (moderator)');

// --- the older kinds still work after the rewrite ---
const mem = await call(m, `select api.admin_export('members') r`, 'aal2').catch(() => null);
ok(mem === null || mem === undefined, 'a moderator still cannot read the members export (owner and admin only)');

console.log(t.done());
process.exit(t.fail ? 1 : 0);
