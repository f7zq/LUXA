// The support item as the owner settled it (migration 042): three packages at 49 / 99 / 549, and the supporter
// distinction is the gold frame and the name colour, earned by a running subscription and lost when it lapses,
// with no badge and no strip anywhere. Kids-mode profiles keep the plain look.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [member, kid] = await addUsers(db, 2);
const as = asUser(db);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${member}','sup_member','داعم',1996,true,false),('${kid}','sup_kid','طفل',2014,true,true)`);
const attempt = async (uid, sql) => { try { await as(uid, 'aal1', () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, sql) => (await as(uid, 'aal1', () => db.query(sql))).rows[0]?.r;

// ---------- the three prices the owner settled ----------
const status = await call(member, `select api.support_status() r`);
ok(status.supporter === false && status.expires_at === null, 'a member starts without a running subscription');
const prices = status.plans.map((p) => `${p.months}:${p.price}`).join(',');
ok(prices === '1:49,2:99,12:549', 'the three packages are 49 for a month, 99 for two months and 549 for a year', prices);

// ---------- gold is a supporter privilege ----------
ok((await attempt(member, `select api.set_style('gold','default') r`)) === 'gold is for supporters', 'a member without a subscription cannot take the gold frame');
ok((await attempt(member, `select api.set_style('none','gold') r`)) === 'gold is for supporters', 'nor the gold name colour');
ok((await call(member, `select api.set_style('navy','green') r`)).frame === 'navy', 'the free frames and colours still work');

// ---------- a running subscription opens it ----------
await db.query(`insert into app.subscriptions(user_id,plan_code,started_at,expires_at) values('${member}','adult-1m',now(),now()+interval '30 days')`);
ok((await call(member, `select api.support_status() r`)).supporter === true, 'a running subscription makes the member a supporter');
ok((await call(member, `select api.set_style('gold','gold') r`)).frame === 'gold', 'and the gold frame and colour are accepted');
ok((await call(member, `select api.my_style() r`)).supporter === true, 'the account page is told the member is a supporter');
const pub = await call('', `select api.profile_style('sup_member') r`);
ok(pub.frame === 'gold' && pub.name_color === 'gold', 'the public profile shows the gold frame and colour', JSON.stringify(pub));

// ---------- a lapsed subscription takes it back without erasing the choice ----------
await db.query(`update app.subscriptions set expires_at = now() - interval '1 day' where user_id='${member}'`);
ok((await call(member, `select api.my_style() r`)).supporter === false, 'an expired subscription ends the supporter state');
const lapsed = await call(member, `select api.my_style() r`);
ok(lapsed.frame === 'none' && lapsed.name_color === 'default', 'and the profile falls back to the plain look', JSON.stringify(lapsed));
const stored = (await db.query(`select frame, name_color from app.profile_style where user_id='${member}'`)).rows[0];
ok(stored.frame === 'gold' && stored.name_color === 'gold', 'while the choice he made is kept and comes back when he pays again', JSON.stringify(stored));
await db.query(`update app.subscriptions set expires_at = now() + interval '30 days' where user_id='${member}'`);
ok((await call(member, `select api.my_style() r`)).frame === 'gold', 'paying again brings the gold back with no second choice');

// ---------- kids stay plain, and nothing is public but the frame and the colour ----------
await db.query(`insert into app.subscriptions(user_id,plan_code,started_at,expires_at) values('${kid}','u18-50-1m',now(),now()+interval '30 days')`);
const kidStyle = await call('', `select api.profile_style('sup_kid') r`);
ok(kidStyle.frame === 'none' && kidStyle.name_color === 'default', 'a kids-mode profile keeps the plain look even with a subscription', JSON.stringify(kidStyle));
const pubText = JSON.stringify(pub);
ok(!/supporter|expires|subscription/i.test(pubText), 'the public style reply says nothing about being a supporter: no badge, no flag', pubText);

t.done('t037');
