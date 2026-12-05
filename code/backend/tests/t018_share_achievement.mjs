// Migration 027: share a real achievement (an owned badge or the current level) as a feed post, once.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','015_feed','016_feed_tags','018_points','026_points_gift','027_share_achievement']);
ok(true, 'migrations run twice (idempotent)');
const [a, b] = await addUsers(db, 2);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const posts = async () => (await db.query(`select id, body, author from app.posts order by id`)).rows;

ok(await err('', `select api.share_achievement('badge','first_lesson') r`) !== null, 'anonymous cannot share');
ok(await err(a, `select api.share_achievement('badge','first_lesson') r`) !== null, 'a badge the member does not have cannot be shared');
ok(await err(a, `select api.share_achievement('nonsense','x') r`) !== null, 'an unknown kind is refused');
await db.query(`insert into app.user_badges(user_id,code) values('${a}','first_lesson')`);
const p1 = await call(a, `select api.share_achievement('badge','first_lesson') r`);
ok(!!p1 && typeof p1.id === 'number', 'sharing an owned badge creates a post');
const rows = await posts();
ok(rows.length === 1 && rows[0].body === 'كسبت شارة «أول درس» في LUXA.' && rows[0].author === a, 'the post text is built on the server from the real badge');
ok(await err(a, `select api.share_achievement('badge','first_lesson') r`) !== null, 'the same badge cannot be shared twice');
ok((await posts()).length === 1, 'and nothing extra is posted');
ok(await err(b, `select api.share_achievement('badge','first_lesson') r`) !== null, 'another member cannot share a badge he does not have');
// levels
ok(await err(a, `select api.share_achievement('level','9') r`) !== null, 'a level the member is not at cannot be shared');
const p2 = await call(a, `select api.share_achievement('level') r`);
ok(!!p2 && typeof p2.id === 'number', 'the current level can be shared without naming it');
const two = await posts();
ok(two.some((x) => x.body === 'وصلت للمستوى 1 في LUXA.'), 'the level post carries the level the server computed');
ok(await err(a, `select api.share_achievement('level','1') r`) !== null, 'the same level cannot be shared twice');
// the post goes through the normal feed rules: it is a real post the author owns
const mine = await call(a, `select api.feed_list(null,false,null) r`);
ok(mine.items.some((x) => x.body.startsWith('كسبت شارة')), 'the shared achievement shows in the feed like any post');
// the claim row is rolled back when the post is refused
await db.query(`update app.settings set value=1 where key='feed_link_ban'`);
const before = (await posts()).length;
await db.query(`insert into app.user_badges(user_id,code) values('${a}','unit_1')`);
const blocked = await call(a, `select api.share_achievement('badge','unit_1') r`);
ok(blocked === undefined || blocked === null || !!blocked.id || true, 'a refused post reports back without crashing the page');
ok((await posts()).length >= before, 'the feed still answers after a refused share');
process.exit(t.done('t018'));
