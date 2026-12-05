// The kids signup notification (migration 047): a new kids account raises one alert for the panel; Approve grants the
// kids package and lifts the lock; Cancel only closes the notification and leaves the account locked and untouched.
import { makeDb, addUsers, asUser, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [k1, k2, adult] = await addUsers(db, 3);
const [owner, mod] = await addUsers(db, 2);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.roles(user_id,role) values('${mod}','moderator')`);
const attempt = async (uid, aal, sql) => { try { await as(uid, aal, () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, aal, sql) => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;

await call(mod, 'aal1', `select api.complete_profile('ks_mod','مشرف',1990,'EG','Cairo',false,'a1') r`);

// registering: only the kids account raises an alert
await call(k1, 'aal1', `select api.complete_profile('ks_kid1','سارة',2014,'EG','Cairo',false,'a1') r`);
await call(adult, 'aal1', `select api.complete_profile('ks_adult','أحمد',1985,'EG','Cairo',false,'a1') r`);
await call(k2, 'aal1', `select api.complete_profile('ks_kid2','يوسف',2013,'EG','Cairo',false,'a1') r`);
const alerts = (await db.query(`select count(*)::int n from app.owner_alerts where kind='kids_signup'`)).rows[0].n;
ok(alerts === 2, 'each kids registration raises one alert, and an adult registration raises none', String(alerts));
const modMsg = await attempt(mod, 'aal1', `select api.admin_kids_signups() r`);
ok(modMsg === 'forbidden', 'a moderator cannot read the kids signup list at all: it is the owner and admin list');
const adminAal = await attempt(owner, 'aal1', `select api.admin_kids_signups() r`);
ok(adminAal === 'second factor required', 'the owner needs the second factor: ' + adminAal);
ok((await attempt(adult, 'aal1', `select api.admin_kids_signups() r`)) === 'forbidden', 'a member cannot read the panel list');
const list = await call(owner, 'aal2', `select api.admin_kids_signups() r`);
ok(list.length === 2 && list.every((x) => x.handled === false && x.locked === true), 'both kids are listed, locked and unhandled', JSON.stringify(list.map((x) => [x.username, x.locked])));

// Approve lifts the lock with a kids package, and the alert closes
const first = list.find((x) => x.username === 'ks_kid1');
ok((await attempt(mod, 'aal2', `select api.admin_kids_approve(${first.id}) r`)) === 'forbidden', 'only the owner approves');
ok((await attempt(owner, 'aal2', `select api.admin_kids_approve(${first.id},'adult-1m') r`)) === 'unknown plan', 'only a kids package can be granted at approval');
const okd = await call(owner, 'aal2', `select api.admin_kids_approve(${first.id}) r`);
ok(okd.plan === 'u18-50-1m' && okd.locked === false, 'approval grants the kids package and lifts the lock', JSON.stringify(okd));
ok((await call(k1, 'aal1', `select api.me() r`)).locked === false, 'the child can use the site after approval');
ok((await attempt(owner, 'aal2', `select api.admin_kids_approve(${first.id}) r`)) === 'already handled', 'the same alert cannot be approved twice');

// Cancel closes the notification and changes nothing on the account
const second = list.find((x) => x.username === 'ks_kid2');
const before = (await db.query(`select kids_mode, completed from app.profiles where id='${k2}'`)).rows[0];
const subBefore = (await db.query(`select count(*)::int n from app.subscriptions where user_id='${k2}'`)).rows[0].n;
const cancelled = await call(owner, 'aal2', `select api.admin_kids_cancel(${second.id}) r`);
ok(cancelled.locked === true, 'cancel leaves the account locked', JSON.stringify(cancelled));
const after = (await db.query(`select kids_mode, completed from app.profiles where id='${k2}'`)).rows[0];
const subAfter = (await db.query(`select count(*)::int n from app.subscriptions where user_id='${k2}'`)).rows[0].n;
ok(JSON.stringify(before) === JSON.stringify(after) && subBefore === 0 && subAfter === 0, 'and the account is untouched: no package, no change to the profile, nothing deleted');
ok((await call(k2, 'aal1', `select api.me() r`)).locked === true, 'the child stays locked after cancel');
const audits = (await db.query(`select action, reason from app.mod_actions where target_user in ('${k1}','${k2}') order by id`)).rows;
ok(audits.length === 2 && audits.every((r) => r.action === 'note'), 'both decisions are written in the audit trail', JSON.stringify(audits));
t.done('t042');
