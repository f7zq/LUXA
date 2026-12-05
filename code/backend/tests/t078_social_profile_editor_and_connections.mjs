import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker();
const files = (await import('node:fs')).readdirSync(new URL('../migrations/', import.meta.url))
  .filter((file) => file.endsWith('.sql') && file !== '006b_storage_receipts.sql')
  .sort().map((file) => file.replace('.sql', ''));
const db = await makeDb(files);
const ids = await addUsers(db, 25);
const [owner, visitor, following, banned, closed] = ids;
const others = ids.slice(5);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,hide_location) values
  ('${owner}','social_owner','Old Name',1990,true,false),
  ('${visitor}','social_visitor','Visitor',1990,true,false),
  ('${following}','social_following','Following Member',1990,true,false),
  ('${banned}','social_banned','Banned Member',1990,true,false),
  ('${closed}','social_closed','Closed Member',1990,true,false)`);
for (let i=0;i<others.length;i++) {
  await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values('${others[i]}','social_${String(i).padStart(2,'0')}','Member ${i}',1990,true)`);
}
await db.query(`update app.profiles set closed_at=now() where id='${closed}'`);
await db.query(`insert into app.user_standing(user_id,banned_at,ban_kind) values('${banned}',now(),'permanent')`);
await db.query(`insert into app.follows(follower,followee) values
  ('${visitor}','${owner}'),('${owner}','${following}'),('${banned}','${owner}'),('${closed}','${owner}')`);
for (const id of others) await db.query(`insert into app.follows(follower,followee) values('${id}','${owner}')`);
const as = asUser(db);

const before = (await as('', '', () => db.query(`select api.public_profile('social_owner') r`))).rows[0].r;
t.ok('public profile returns a completed member', before.found === true);
t.ok('public profile provides the member bio field', before.bio === '');

const saved = (await as(owner, 'aal1', () => db.query(`select api.profile_update('New Display Name','Learning English every day',true) r`))).rows[0].r;
t.ok('member can change their own display name and bio', saved.display_name === 'New Display Name' && saved.bio === 'Learning English every day');
t.ok('member can hide their location', saved.location_hidden === true);
const after = (await as('', '', () => db.query(`select api.public_profile('social_owner') r`))).rows[0].r;
t.ok('public profile reflects saved bio and does not return hidden location', after.bio === 'Learning English every day' && after.country === null && after.governorate === null);
t.ok('invalid display names are rejected', await as(owner, 'aal1', () => thr(() => db.query(`select api.profile_update('X','bio',true)`))) !== null);
t.ok('bios longer than the limit are rejected', await as(owner, 'aal1', () => thr(() => db.query(`select api.profile_update('Valid Name',repeat('x',301),true)`))) !== null);
t.ok('anonymous visitors cannot edit profiles', await as('', '', () => thr(() => db.query(`select api.profile_update('Attacker','changed',false)`))) !== null);
t.ok('members cannot edit another member profile', await as(visitor, 'aal1', () => thr(() => db.query(`select api.profile_update('Stolen Name','changed',false)`))) !== null);

const list = (await as('', '', () => db.query(`select api.profile_connections('social_owner','followers',null) r`))).rows[0].r;
t.ok('public profile exposes only completed, active, non-banned followers', list.found && list.total === 21 && list.items.length === 20);
t.ok('connection list has a next page and a stable cursor', list.has_more === true && typeof list.next_cursor === 'string');
const next = (await as('', '', () => db.query(`select api.profile_connections('social_owner','followers','${list.next_cursor}') r`))).rows[0].r;
t.ok('connection list pagination returns the final remaining members', next.items.length === 1 && next.has_more === false);
t.ok('connection list never includes banned or closed accounts', ![...list.items, ...next.items].some((m) => ['social_banned','social_closed'].includes(m.username)));
const followingList = (await as('', '', () => db.query(`select api.profile_connections('social_owner','following',null) r`))).rows[0].r;
t.ok('following list returns the correct public member', followingList.total === 1 && followingList.items[0].username === 'social_following');
t.ok('unknown connection types are rejected', await as('', '', () => thr(() => db.query(`select api.profile_connections('social_owner','secrets',null)`))) !== null);
const hiddenProfile = (await as('', '', () => db.query(`select api.public_profile('social_closed') r`))).rows[0].r;
const bannedProfile = (await as('', '', () => db.query(`select api.public_profile('social_banned') r`))).rows[0].r;
t.ok('closed accounts are not publicly discoverable', hiddenProfile.found === false);
t.ok('permanently banned accounts are not publicly discoverable', bannedProfile.found === false);
t.ok('a member cannot follow a banned account', await as(visitor, 'aal1', () => thr(() => db.query(`select api.follow_set('social_banned',true)`))) !== null);
await db.query(`update app.profiles set completed=false where id='${visitor}'`);
t.ok('an incomplete profile cannot follow other members', await as(visitor, 'aal1', () => thr(() => db.query(`select api.follow_set('social_following',true)`))) !== null);

process.exit(t.done('t078'));
