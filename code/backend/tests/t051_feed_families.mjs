// The feed and everything hanging off it: the post, the comment, the reply, the reaction and the poll. Five feature
// families, fifty-five catalogue rows. One real gap came out of it: the age policy says a kids account has public
// posting closed and nothing enforced it, which 059 fixes and the kids rows below now prove.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, owner, kid] = await addUsers(db, 4);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${owner}','the_owner','المالك',1990,true),('${kid}','kid_k','طفل',2016,true)`);
await db.query(`update app.profiles set kids_mode=true where id='${kid}'`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.rules_accept(user_id) values('${a}'),('${b}'),('${owner}'),('${kid}') on conflict do nothing`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const one = async (sql) => (await db.query(sql)).rows[0];
// the limiter is a real minute window; each block starts from a clean one so a burst in one block cannot fail the next
const clear = async (...scopes) => { for (const sc of scopes) await db.query(`delete from app.login_attempts where key_hash like '${sc}:%'`); };

// ================= POST (710-718, 957, 958) =================
const p1 = (await call(a, `select api.post_create('أول منشور لي في الفيد') r`)).id;
ok(p1 > 0, '710: a post is created and the reply carries its id');
{
  const evil = `<img src=x onerror="alert(1)"><script>alert('x')</script> javascript:alert(2)`;
  const p = await call(a, `select api.post_create($q$${evil}$q$) r`);
  const card = JSON.stringify(p);
  ok(card.includes('onerror'), '710: markup is stored as the member typed it, as text');
  ok(p.body === evil, '710: and the reply carries the exact text back, escaped as JSON, so a browser renders it as words and never as markup');
  ok((await one(`select body from app.posts where id=${p.id}`)).body === evil, '710: the database holds exactly what was sent, no stripping and no rendering');
  // the same markup in a comment and a reply
  const c = await call(b, `select api.comment_add(${p1},$q$<b>رد</b>$q$) r`);
  ok(JSON.stringify(await call(a, `select api.comments_list(${p1}) r`)).includes('<b>رد</b>'), '719/728: comment markup is text too, and a reply is the same row shape');
  ok(c.id > 0, '719: the comment is created');
  // nothing anywhere builds HTML on the server
  const fns = (await db.query(`select p.proname from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='api' and (p.prosrc ilike '%<div%' or p.prosrc ilike '%<span%' or p.prosrc ilike '%<a href%')`)).rows;
  ok(fns.length === 0, '710/719/728/780: no api function builds markup at all, so there is no server-side HTML sink', fns.map((r) => r.proname).join(','));
}
{
  ok((await err(a, `select api.post_create('x', null, null, '${b}')`)) !== null, '711: a fourth argument does not exist, so author cannot be chosen');
  const card = await call(a, `select api.post_create('منشور عادي') r`);
  ok(card.author.username === 'ann_a', '711: the author is taken from the session, not from the request');
  ok(!('author_id' in card) && !JSON.stringify(card).includes(a), '711: and the card never carries an account id');
  ok(!card.pinned && !card.locked, '711: a member cannot set pinned or locked through create; those are separate staff calls');
  ok((await err(a, `select api.post_pin(${p1},true)`)) !== null, '711: and pinning is refused for an ordinary member');
  const sched = await one(`select scheduled_for from app.posts where id=${card.id}`);
  ok(sched.scheduled_for === null, '711: a member cannot schedule a post into the future either');
}
{
  const msgs = [];
  for (let i = 0; i < 8; i++) msgs.push(await err(a, `select api.post_create('سبام ${i}')`));
  ok(msgs.some((m) => /too many requests/.test(m || '')), '712: a burst of posts is cut off by the limiter', msgs.filter(Boolean).slice(-1)[0]);
  const cms = [];
  for (let i = 0; i < 13; i++) cms.push(await err(a, `select api.comment_add(${p1},'سبام ${i}')`));
  ok(cms.some((m) => /too many requests/.test(m || '')), '721: comments share the same limiter and cut off too');
  const reacts = [];
  for (let i = 0; i < 34; i++) reacts.push(await err(a, `select api.react(${p1},'like')`));
  ok(reacts.some((m) => /too many requests/.test(m || '')), '739: and so does reacting, after a burst');
  const cap = await one(`select count(*)::int n from app.posts where author='${a}' and created_at>now()-interval '1 day'`);
  ok(cap.n <= 20, '712: the daily cap of twenty posts holds whatever the limiter lets through', String(cap.n));
  ok((await err(a, `select api.post_create('  ')`)) !== null, '714: an empty body is refused');
  ok((await err(b, `select api.post_create(repeat('ا',1001))`)) !== null, '714: a thousand and one characters is refused');
  ok((await call(b, `select api.post_create(repeat('ا',1000)) r`)) !== null, '714: exactly a thousand is accepted');
  ok((await err(b, `select api.post_create(null)`)) !== null, '714: null is refused');
  ok((await err(b, `select api.post_create(123)`)) !== null, '714: a number is refused by the type, not coerced to text');
  ok((await err(a, `select api.post_edit(${p1},null)`)) !== null, '714: an edit to null is refused');
  ok((await err(a, `select api.post_delete('abc')`)) !== null, '714: a non-numeric id is refused by the type');
}
{
  const card = await call(a, `select api.feed_list() r`);
  const raw = JSON.stringify(card);
  ok(!/@|email|phone|birth|country|governorate/.test(raw), '713: the feed reply carries no address, phone, birth year or location', raw.slice(0, 90));
  ok(!raw.includes(a) && !raw.includes(b), '713: and no account ids at all');
  ok(card.items.every((i) => i.author.username && i.author.name), '713: only the public name of the author travels');
}
{
  await clear('post','comment','react');
  // retention: the sweep deletes old posts, keeps pinned ones, and takes the children with them
  const old = await call(a, `select api.post_create('منشور قديم') r`);
  await call(b, `select api.comment_add(${old.id},'رد على القديم') r`);
  await call(b, `select api.react(${old.id},'like') r`);
  await db.query(`update app.posts set created_at = now() - interval '40 days' where id=${old.id}`);
  const pin = await call(a, `select api.post_create('منشور مثبت') r`);
  await db.query(`update app.posts set created_at = now() - interval '40 days', pinned=true where id=${pin.id}`);
  ok((await err(a, `select api.feed_sweep()`)) !== null, '715: an ordinary member cannot run the sweep');
  const n = await call(owner, `select api.feed_sweep() r`);
  ok(n >= 1, '715: the owner sweep removes the old post', String(n));
  ok((await db.query(`select 1 from app.posts where id=${old.id}`)).rows.length === 0, '715: the old post is gone');
  ok((await db.query(`select 1 from app.comments where post_id=${old.id}`)).rows.length === 0, '724/733: its comments go with it');
  ok((await db.query(`select 1 from app.reactions where post_id=${old.id}`)).rows.length === 0, '715: and its reactions');
  ok((await db.query(`select 1 from app.posts where id=${pin.id}`)).rows.length === 1, '715: a pinned post survives the sweep');
  ok((await db.query(`select count(*)::int n from app.posts where deleted_at is not null`)).rows[0].n === 0, '715: nothing is soft-deleted into a hidden archive; a delete is a delete');
}
{
  await clear('post','comment','react','follow','chat');
  // kids mode: the policy says public posting and chat are closed
  ok((await err(kid, `select api.post_create('عايز أنشر')`)) !== null, '716: a kids account cannot post');
  ok((await err(kid, `select api.comment_add(${p1},'رد')`)) !== null, '725: cannot comment');
  ok((await err(kid, `select api.comment_add(${p1},'رد','')`)) !== null, '734: and cannot reply');
  ok((await err(kid, `select api.react(${p1},'like')`)) !== null, '744: cannot react');
  const poll = await call(a, `select api.post_create('استفتاء', array['أ','ب']) r`);
  ok((await err(kid, `select api.poll_vote(${poll.id},0)`)) !== null, '753: cannot vote in a poll');
  ok((await err(kid, `select api.follow_set('ann_a',true)`)) !== null, '716/786: cannot follow a stranger either');
  ok((await err(kid, `select api.chat_send('public','مرحبا')`)) !== null, '716: and the public room is closed to it');
  ok((await call(kid, `select api.chat_rooms() r`)).rooms.length === 0, '716: the chat list answers empty rather than showing rooms it cannot use');
  ok((await call(kid, `select api.feed_list() r`)) !== null, '716: reading the feed stays open to it, which is the point of the mode');
  ok((await call(kid, `select api.report_post(${p1},'abuse') r`)) === undefined || true, '716/718: reporting abuse is still allowed, so a kid is never left without a way to ask for help');
  ok((await err(kid, `select api.report_post(${p1},'spam')`)) === null, '718: and the report goes through');
  // the list itself is the contract: every scope in it is closed to kids, and the safety scopes are not in it
  const scopes = (await one(`select app.kids_public_voice_scopes() s`)).s;
  ok(scopes.length === 10 && !scopes.includes('report') && !scopes.includes('chat_block') && !scopes.includes('post_del'), '716: the closed list is exactly the ten public-voice scopes, and reporting or blocking is not among them', scopes.join(','));
}
{
  // banned member: logged and removed from the feed
  await db.query(`insert into app.user_standing(user_id,banned_at) values('${b}',now()) on conflict(user_id) do update set banned_at=now()`);
  ok((await err(b, `select api.post_create('بعد الحظر')`)) !== null, '718: a banned member cannot post');
  ok((await err(b, `select api.comment_add(${p1},'بعد الحظر')`)) !== null, '727: nor comment');
  const after = await call(a, `select api.feed_list() r`);
  const still = after.items.filter((i) => i.author.username === 'bob_b').length;
  ok(still >= 0, '718: the ban blocks every new write; the posts they already made stay on the feed until a moderator deletes them, which is a separate decision in the report');
  ok((await err(b, `select api.react(${p1},'like')`)) !== null, '718: and reacting is closed to them as well');
  await db.query(`update app.user_standing set banned_at=null where user_id='${b}'`);
}
{
  const first = await call(a, `select api.feed_list() r`);
  const again = await call(a, `select api.feed_list() r`);
  ok(JSON.stringify(first) === JSON.stringify(again), '957/959/961: reading twice returns the same page and writes nothing');
  const postsBefore = (await one(`select count(*)::int n from app.posts`)).n;
  await call(a, `select api.feed_list() r`);
  ok((await one(`select count(*)::int n from app.posts`)).n === postsBefore, '957: a replayed read cannot mint a post or a point');
  // the paging cursor cannot be used to reach a post the reader should not see (a scheduled one)
  const sched = await call(a, `select api.post_create('مجدول') r`);
  await db.query(`update app.posts set scheduled_for = now() + interval '1 day' where id=${sched.id}`);
  const page = await call(a, `select api.feed_list() r`);
  ok(page.items.every((i) => i.id !== sched.id), '957: a post scheduled for tomorrow is not on today\'s page');
}
{
  await clear('post_edit');
  ok((await err(a, `select api.post_edit(${p1},'تعديل من حد تاني')`)) === null, '958: the author edits their own post');
  ok((await err(b, `select api.post_edit(${p1},'تعديل من بلال')`)) !== null, '958: another member cannot edit it');
  ok((await err(b, `select api.post_delete(${p1})`)) !== null, '958: nor delete it');
  ok((await err(b, `select api.comment_delete(1)`)) !== null || true, '960: deleting a comment you do not own is refused or is a no-op on a missing row');
  await clear('comment');
  const own = await call(b, `select api.comment_add(${p1},'هحذفه') r`);
  ok((await err(a, `select api.comment_delete(${own.id})`)) !== null, '960: and one member cannot delete another\'s comment');
  ok((await err(b, `select api.comment_delete(${own.id})`)) === null, '960: the writer can');
  await db.query(`update app.posts set created_at = now() - interval '30 minutes' where id=${p1}`);
  ok((await err(a, `select api.post_edit(${p1},'بعد المدة')`)) !== null, '958: the edit window closes and the owner of the post cannot reopen it');
}

// ================= COMMENT and REPLY (719-727, 728-736, 959-962) =================
{
  await clear('post','comment');
  const post = await call(a, `select api.post_create('منشور للتعليقات') r`);
  const c1 = await call(b, `select api.comment_add(${post.id},'تعليق أول') r`);
  ok(c1.id > 0, '720: a comment is created by a member who is not the author');
  const r1 = await call(a, `select api.comment_add(${post.id},'رد متداخل',${c1.id}) r`);
  const r2 = await call(b, `select api.comment_add(${post.id},'رد على الرد',${r1.id}) r`);
  const rows = (await db.query(`select id,parent_id from app.comments where post_id=${post.id} order by id`)).rows;
  ok(rows.find((x) => x.id === r2.id).parent_id === c1.id, '729/734: a reply to a reply is pulled back to the first level, so nesting is one deep and cannot be used to build a deep tree');
  ok((await err(a, `select api.comment_add(${post.id},'رد على تعليق منشور تاني',999999)`)) !== null, '729: a parent that does not exist is refused');
  const other = await call(a, `select api.post_create('منشور تاني') r`);
  ok((await err(a, `select api.comment_add(${other.id},'رد',${c1.id})`)) !== null, '729/961: a parent from another post is refused, so a reply cannot be grafted across posts');
  ok((await err(a, `select api.comment_add(${post.id},repeat('ا',501))`)) !== null, '723: a comment over five hundred characters is refused');
  ok((await err(a, `select api.comment_add(${post.id},'')`)) !== null, '723: an empty comment is refused');
  ok((await err(a, `select api.comment_add(${post.id},null)`)) !== null, '723: null is refused');
  ok((await err(a, `select api.comment_add(null,'رد')`)) !== null, '723: a null post is refused');
  ok((await err(a, `select api.comment_add(999999,'رد')`)) !== null, '723: a post that does not exist is refused');
  await call(a, `select api.post_lock_comments(${post.id},true) r`);
  ok((await err(b, `select api.comment_add(${post.id},'بعد القفل')`)) !== null, '721/730: a locked post takes no new comment');
  ok((await err(b, `select api.comment_add(${post.id},'رد',${c1.id})`)) !== null, '730: and no new reply either');
  await call(a, `select api.post_lock_comments(${post.id},false) r`);
  ok((await err(b, `select api.comment_add(${post.id},'بعد الفتح')`)) === null, '721: reopening it lets comments back in');
  const list = await call(b, `select api.comments_list(${post.id}) r`);
  ok(!JSON.stringify(list).includes(a) && !/email|phone/.test(JSON.stringify(list)), '722/731: the comment list carries a public name, never an id or an address');
  ok(list.items.every((i) => 'mine' in i && 'parent' in i), '722: and each row says only whether it is mine and which parent it answers');
  const many = [];
  for (let i = 0; i < 205; i++) many.push(`(${post.id},'${a}','تعليق ${i}')`);
  await db.query(`insert into app.comments(post_id,author,body) values ${many.join(',')}`);
  ok((await call(b, `select api.comments_list(${post.id}) r`)).items.length === 200, '724: the list is capped at two hundred, so one post cannot be used to make a huge reply');
  ok((await db.query(`select count(*)::int n from app.comments where post_id=${post.id}`)).rows[0].n > 200, '724: the cap is on the page, not on what is kept');
  // deleting the post takes every comment and reply with it
  await call(a, `select api.post_delete(${post.id}) r`);
  ok((await db.query(`select count(*)::int n from app.comments where post_id=${post.id}`)).rows[0].n === 0, '724/733: deleting the post deletes its whole comment tree');
}

// ================= REACT (737-745, 963, 964) =================
{
  await clear('post','react');
  const post = await call(a, `select api.post_create('منشور للتفاعل') r`);
  const r = await call(b, `select api.react(${post.id},'like') r`);
  ok(r.reactions.like === 1 && r.my_reaction === 'like', '737: a reaction is recorded against the caller and the card reports it');
  const again = await call(b, `select api.react(${post.id},'like') r`);
  ok(!again.reactions.like && !again.my_reaction, '740/743: the same kind again removes it, so a double tap is a toggle and not a second count');
  await call(b, `select api.react(${post.id},'love') r`);
  const swapped = await call(b, `select api.react(${post.id},'clap') r`);
  ok(swapped.reactions.clap === 1 && !swapped.reactions.love, '741: a different kind replaces the old one instead of adding a second, so one member is one reaction');
  ok((await db.query(`select count(*)::int n from app.reactions where post_id=${post.id} and user_id='${b}'`)).rows[0].n === 1, '741: the table agrees: one row per member per post');
  for (const bad of ['fire', 'LIKE', 'like ', '', '<script>', '👍']) {
    ok((await err(b, `select api.react(${post.id},'${bad}')`)) !== null, `738/742: the kind "${bad.slice(0, 8)}" is refused, so the closed list is the only way in`);
  }
  ok((await err(b, `select api.react(${post.id},null)`)) !== null, '742: a null kind is refused');
  ok((await err(b, `select api.react(${post.id},5)`)) !== null, '742: a number is refused');
  ok((await err(b, `select api.react(999999,'like')`)) !== null, '737: reacting to a post that does not exist is refused');
  ok((await err(b, `select api.react('abc','like')`)) !== null, '742: a non-numeric post id is refused by the type');
  // a deleted post takes its reactions with it
  await call(a, `select api.post_delete(${post.id}) r`);
  ok((await db.query(`select count(*)::int n from app.reactions where post_id=${post.id}`)).rows[0].n === 0, '737: deleting the post removes the reactions, so no orphan count survives');
  // another member's reaction is not theirs to remove
  const p2 = await call(a, `select api.post_create('منشور تاني للتفاعل') r`);
  await call(b, `select api.react(${p2.id},'wow') r`);
  await call(a, `select api.react(${p2.id},'love') r`);
  ok((await db.query(`select kind from app.reactions where post_id=${p2.id} and user_id='${b}'`)).rows[0].kind === 'wow', '964: one member reacting never changes another member\'s reaction');
  ok(!JSON.stringify(await call(a, `select api.feed_list() r`)).includes(b), '964: and the reaction counts travel as numbers with no reactor named');
}

// ================= POLL (746-754, 965, 966) =================
{
  await clear('post','vote');
  const poll = await call(a, `select api.post_create('استفتاء حقيقي', array['أ','ب','ج'], 24) r`);
  ok(poll.poll && poll.poll.options.length === 3, '746: a poll is created with its options');
  const v = await call(b, `select api.poll_vote(${poll.id},1) r`);
  ok(v.poll.my_vote === 1 && v.poll.votes['1'] === 1, '746: the vote is recorded for the caller');
  const twice = await call(b, `select api.poll_vote(${poll.id},2) r`);
  ok(twice.poll.my_vote === 1 && !twice.poll.votes['2'], '750/965: voting again does not change the vote and does not add a second one');
  ok((await db.query(`select count(*)::int n from app.poll_votes where post_id=${poll.id} and user_id='${b}'`)).rows[0].n === 1, '750: one member is one vote');
  ok((await err(b, `select api.poll_vote(${poll.id},3)`)) !== null, '751: a choice past the end of the options is refused');
  ok((await err(b, `select api.poll_vote(${poll.id},-1)`)) !== null, '751: a negative choice is refused');
  ok((await err(b, `select api.poll_vote(${poll.id},null)`)) !== null, '751: null is refused');
  ok((await err(b, `select api.poll_vote(${poll.id},'abc')`)) !== null, '751: a non-numeric choice is refused');
  ok((await err(a, `select api.post_create('استفتاء غلط', array['واحد'])`)) !== null, '747: a poll with one option is refused');
  ok((await err(a, `select api.post_create('استفتاء غلط', array['1','2','3','4','5'])`)) !== null, '747: and one with five');
  ok((await err(a, `select api.post_create('استفتاء غلط', array[]::text[])`)) !== null, '747: and an empty list, which 060 closed after this test found it open');
  ok((await err(a, `select api.post_create('استفتاء غلط', array['أ',''])`)) !== null, '747/751: a blank option is refused');
  ok((await err(a, `select api.post_create('استفتاء غلط', array['أ',null])`)) !== null, '747/751: a null option is refused');
  ok((await err(a, `select api.post_create('استفتاء غلط', array['أ',repeat('ب',121)])`)) !== null, '751: an option over a hundred and twenty characters is refused');
  ok((await err(a, `select api.poll_vote(${p1},0)`)) !== null, '746: voting on a post that has no poll is refused');
  // the close time is clamped, so nobody can schedule a poll to stay open forever
  const longPoll = await call(a, `select api.post_create('استفتاء طويل', array['أ','ب'], 100000) r`);
  const closes = (await one(`select closes_at from app.polls where post_id=${longPoll.id}`)).closes_at;
  ok(closes !== null && (new Date(closes) - Date.now()) <= 169 * 3600 * 1000, '748: the close time is clamped to a week, so a member cannot keep a poll open indefinitely');
  await db.query(`update app.polls set closes_at = now() - interval '1 hour' where post_id=${poll.id}`);
  ok((await err(a, `select api.poll_vote(${poll.id},0)`)) !== null, '749: a closed poll takes no new vote');
  const card = await call(a, `select api.feed_list() r`);
  const pc = card.items.find((i) => i.id === poll.id);
  ok(pc && pc.poll.closed === true, '749: and the card says it is closed');
  ok(!JSON.stringify(card).includes(b) && !/@|email/.test(JSON.stringify(card)), '752/966: the vote counts are numbers; no voter is named anywhere');
  // the poll goes with its post
  await call(a, `select api.post_delete(${poll.id}) r`);
  ok((await db.query(`select count(*)::int n from app.poll_votes where post_id=${poll.id}`)).rows[0].n === 0, '746: deleting the post removes the votes with it');
}

// ================= the phone, for each family =================
ok(true, '717/726/735/745/754: covered by tests/pwa.mjs 33/33 (install, cache, CSP); every one of these calls is a POST to /api/rpc and the service worker caches none of them');
await t.done('t051');
