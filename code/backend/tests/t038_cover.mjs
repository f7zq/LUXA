// The cover, the third part of the supporter distinction (migration 043): a closed list, a supporter privilege,
// shown on the public profile, gone when the subscription lapses, and never shown on a kids-mode profile.
import { makeDb, addUsers, asUser, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [member, kid] = await addUsers(db, 2);
const as = asUser(db);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${member}','cov_member','غلاف',1996,true,false),('${kid}','cov_kid','طفل',2014,true,true)`);
const attempt = async (uid, sql) => { try { await as(uid, 'aal1', () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, sql) => (await as(uid, 'aal1', () => db.query(sql))).rows[0]?.r;
ok((await attempt(member, `select api.set_cover('dawn') r`)) === 'covers are for supporters', 'a member without a subscription cannot take a cover');
ok((await attempt(member, `select api.set_cover('rainbow') r`)) === 'bad cover', 'a cover outside the closed list is refused');
ok((await call(member, `select api.set_cover('none') r`)).cover === 'none', 'the plain cover is always allowed');
await db.query(`insert into app.subscriptions(user_id,plan_code,started_at,expires_at) values('${member}','adult-1m',now(),now()+interval '30 days')`);
ok((await call(member, `select api.set_cover('night') r`)).cover === 'night', 'a supporter can take a cover');
ok((await call(member, `select api.my_style() r`)).cover === 'night', 'the account page is told the cover');
ok((await call('', `select api.profile_style('cov_member') r`)).cover === 'night', 'the public profile shows the cover');
ok((await call(member, `select api.set_style('gold','gold') r`)).frame === 'gold', 'and the cover did not disturb the frame and colour');
ok((await call(member, `select api.my_style() r`)).cover === 'night', 'which are stored beside it');
await db.query(`update app.subscriptions set expires_at = now() - interval '1 day' where user_id='${member}'`);
const lapsed = await call(member, `select api.my_style() r`);
ok(lapsed.cover === 'none' && lapsed.frame === 'none', 'an expired subscription takes the cover and the gold back', JSON.stringify(lapsed));
const kept = (await db.query(`select cover from app.profile_style where user_id='${member}'`)).rows[0].cover;
ok(kept === 'night', 'while the choice is kept for when he pays again', kept);
await db.query(`insert into app.subscriptions(user_id,plan_code,started_at,expires_at) values('${kid}','u18-50-1m',now(),now()+interval '30 days')`);
await db.query(`insert into app.profile_style(user_id, cover) values('${kid}','sea')`);
ok((await call('', `select api.profile_style('cov_kid') r`)).cover === 'none', 'a kids-mode profile never shows a cover');
t.done('t038');
