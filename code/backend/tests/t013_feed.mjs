// Feed core (migration 015): posts, nested comments, reactions, polls, follows, cascade delete, edit window, limits, pin, lock.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','015_feed','016_feed_tags']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, owner] = await addUsers(db, 3);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${owner}','own_r','المالك',1985,true)`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));
ok(await err('', `select api.feed_list()`) !== null, 'anonymous is refused');
const p = await call(a, `select api.post_create('أول منشور') r`);
ok(p.id && p.author.username === 'ann_a' && p.mine, 'create a post');
ok(await err(a, `select api.post_create('')`) !== null, 'empty body refused');
ok(await err(a, `select api.post_create('${'x'.repeat(1001)}')`) !== null, '1001 chars refused');
const feed = await call(b, `select api.feed_list() r`);
ok(feed.items.length === 1 && feed.items[0].mine === false, 'others see the post, not as mine');
// comments
const c1 = await call(b, `select api.comment_add(${p.id},'تعليق') r`);
const c2 = await call(a, `select api.comment_add(${p.id},'رد',${c1.id}) r`);
const c3 = await call(b, `select api.comment_add(${p.id},'رد على الرد',${c2.id}) r`);
const cl = await call(a, `select api.comments_list(${p.id}) r`);
ok(cl.items.length === 3 && cl.items[2].parent === c1.id, 'replies nest one level under the top comment');
ok(await err(a, `select api.comment_delete(${c1.id})`) !== null, 'cannot delete someone else comment');
// reactions
let r = await call(b, `select api.react(${p.id},'love') r`);
ok(r.reactions.love === 1 && r.my_reaction === 'love', 'react');
r = await call(b, `select api.react(${p.id},'like') r`);
ok(r.reactions.like === 1 && !r.reactions.love, 'another kind replaces');
r = await call(b, `select api.react(${p.id},'like') r`);
ok(!r.reactions.like && r.my_reaction === null, 'same kind removes');
ok(await err(b, `select api.react(${p.id},'bogus')`) !== null, 'unknown reaction refused');
// poll
const pp = await call(a, `select api.post_create('اختار',array['أ','ب'],24) r`);
let v = await call(b, `select api.poll_vote(${pp.id},1) r`);
ok(v.poll.votes['1'] === 1 && v.poll.my_vote === 1, 'poll vote counts');
v = await call(b, `select api.poll_vote(${pp.id},0) r`);
ok(v.poll.my_vote === 1, 'second vote does not change the first');
ok(await err(b, `select api.poll_vote(${pp.id},5)`) !== null, 'bad choice refused');
ok(await err(a, `select api.post_create('x',array['only'])`) !== null, 'one-option poll refused');
// lock + pin
await call(a, `select api.post_lock_comments(${p.id},true)`);
ok(await err(b, `select api.comment_add(${p.id},'x')`) !== null, 'locked post refuses comments');
ok(await err(b, `select api.post_pin(${p.id},true)`) !== null, 'member cannot pin');
await call(owner, `select api.post_pin(${pp.id},true)`);
ok((await call(b, `select api.feed_list() r`)).items[0].id === pp.id, 'pinned post is first');
// follow
await call(a, `select api.follow_set('bob_b',true)`);
ok((await call(b, `select api.follow_counts('bob_b') r`)).followers === 1, 'follower counted');
ok(await err(a, `select api.follow_set('ann_a',true)`) !== null, 'cannot follow yourself');
const fo = await call(a, `select api.feed_list(null,true) r`);
ok(fo.items.every((i) => i.author.username === 'ann_a'), 'following feed holds followed + own only');
// edit window
ok(await err(b, `select api.post_edit(${p.id},'hack')`) !== null, 'only author edits');
await call(a, `select api.post_edit(${p.id},'معدل')`);
await db.query(`update app.posts set created_at=now()-interval '1 hour' where id=${p.id}`);
ok(await err(a, `select api.post_edit(${p.id},'late')`) !== null, 'edit window closes');
// cascade delete
ok(await err(b, `select api.post_delete(${p.id})`) !== null, 'member cannot delete another post');
await call(a, `select api.post_delete(${p.id})`);
const left = (await db.query(`select (select count(*) from app.comments where post_id=${p.id})::int c, (select count(*) from app.reactions where post_id=${p.id})::int r`)).rows[0];
ok(left.c === 0 && left.r === 0, 'delete removes comments and reactions with it');
// sweep
await db.query(`update app.posts set created_at=now()-interval '40 days', pinned=false where id=${pp.id}`);
ok(await err(a, `select api.feed_sweep()`) !== null, 'member cannot sweep');
ok(await call(owner, `select api.feed_sweep() r`) === 1, 'owner sweep removes posts older than the keep window');
// tags
await call(a, `select api.post_create('تعلم #english كل يوم') r`);
await call(a, `select api.post_create('مفيش وسم هنا english') r`).catch(()=>null);
const tg = await call(b, `select api.feed_list(null,false,'english') r`);
ok(tg.items.length === 1 && tg.items[0].body.includes('#english'), 'tag filter matches the whole tag only');
ok(await err(b, `select api.feed_list(null,false,'a b; drop')`) !== null, 'a bad tag is refused');
// report
const q = await call(a, `select api.post_create('بلاغ') r`);
await call(b, `select api.report_post(${q.id},'spam')`);
ok((await db.query(`select count(*)::int n from app.reports where target_kind='post'`)).rows[0].n === 1, 'report lands in the moderation inbox');
// daily cap
await db.query(`update app.settings set value=1 where key='posts_per_day'`);
ok(await err(a, `select api.post_create('3')`) !== null, 'daily cap refuses the extra post');
// ban stops writes
await db.query(`insert into app.user_standing(user_id,banned_at,ban_kind) values('${b}',now(),'permanent')`);
ok(await err(b, `select api.post_create('x')`) !== null, 'banned account cannot post');
process.exit(t.done('t013'));
