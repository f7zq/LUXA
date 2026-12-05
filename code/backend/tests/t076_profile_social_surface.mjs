import { makeDb, addUsers, asUser, checker } from './harness.mjs';
const t = checker();
const ok = (condition, message) => t.ok(message, condition);
const migrations = (await import('node:fs')).readdirSync(new URL('../migrations/', import.meta.url))
  .filter((file) => file.endsWith('.sql') && file !== '006b_storage_receipts.sql')
  .sort().map((file) => file.replace('.sql', ''));
const db = await makeDb(migrations);
const [author, follower, other] = await addUsers(db, 3);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,created_at) values
  ('${author}','profile_author','Profile Author',1990,true,now()-interval '30 days'),
  ('${follower}','profile_follower','Profile Follower',1992,true,now()-interval '20 days'),
  ('${other}','profile_other','Other Member',1994,true,now()-interval '10 days')`);
await db.query(`insert into app.rules_accept(user_id) values('${author}'),('${follower}'),('${other}')`);
await db.query(`insert into app.posts(author,body,created_at) values
  ('${author}','A public learning post',now()-interval '2 hours'),
  ('${author}','Another public post',now()-interval '1 hour')`);
await db.query(`insert into app.posts(author,body,scheduled_for) values('${author}','A future post',now()+interval '1 day')`);
await db.query(`insert into app.posts(author,body,deleted_at) values('${author}','A deleted post',now())`);
await db.query(`insert into app.posts(author,body,review_state) values('${author}','A pending post','pending')`);
await db.query(`insert into app.follows(follower,followee) values('${follower}','${author}'),('${author}','${other}')`);
const as = asUser(db);

const anonymousStats = (await as('', '', () => db.query(`select api.profile_social_stats('profile_author') as r`))).rows[0].r;
ok(anonymousStats.found === true, 'public visitor can read the existence of a completed profile');
ok(anonymousStats.posts === 2, 'public stats count only published and non-deleted posts');
ok(anonymousStats.followers === 1 && anonymousStats.following === 1, 'public profile stats return follower and following counts');
ok(anonymousStats.i_follow === false, 'anonymous visitors are never reported as following a member');

const publicPosts = (await as('', '', () => db.query(`select api.profile_posts('profile_author') as r`))).rows[0].r;
ok(publicPosts.found === true && publicPosts.total === 2, 'public profile posts return only approved, visible, non-deleted posts');
ok(publicPosts.items.length === 2, 'public profile posts do not expose pending-review posts');
ok(publicPosts.items[0].body === 'Another public post', 'public profile posts are ordered newest first');
ok(publicPosts.items.every((post) => post.mine === false), 'anonymous profile post responses never claim ownership');
ok(publicPosts.items.every((post) => post.author.username === 'profile_author'), 'each post identifies its author through the public author summary');

const followingStats = (await as(follower, 'aal1', () => db.query(`select api.profile_social_stats('profile_author') as r`))).rows[0].r;
ok(followingStats.i_follow === true, 'signed-in profile visitor receives the correct follow state');
const ownPosts = (await as(author, 'aal1', () => db.query(`select api.profile_posts('profile_author') as r`))).rows[0].r;
ok(ownPosts.items.every((post) => post.mine === true), 'the author sees their own posts marked as theirs');
const missing = (await as('', '', () => db.query(`select api.profile_posts('missing_member') as r`))).rows[0].r;
ok(missing.found === false && missing.items.length === 0, 'unknown usernames return an empty public profile post result');

process.exit(t.done('t076'));
