// The kids lock (migration 046): a new kids account is locked on the server until the kids package is active on it,
// and it lifts by an owner assignment, by a payment, and comes back when the subscription lapses.
import { makeDb, addUsers, asUser, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [kid, adult] = await addUsers(db, 2);
const [owner] = await addUsers(db, 1);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${kid}','kl_kid','سارة',2014,true,true),('${adult}','kl_adult','أحمد',1985,true,false),('${owner}','kl_owner','المالك',1980,true,false)`);
const call = async (uid, aal, sql) => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;

const me = await call(kid, 'aal1', `select api.me() r`);
ok(me.locked === true && me.lock_reason === 'kids_package', 'a new kids account is locked, and the reason is the kids package', JSON.stringify({ locked: me.locked, reason: me.lock_reason }));
ok((await call(adult, 'aal1', `select api.me() r`)).locked === false, 'an adult account is never locked');
const info = await call(kid, 'aal1', `select api.kids_lock_info() r`);
ok(info.locked === true && info.plans.length >= 3 && info.plans.every((p) => p.price > 0), 'the lock page lists the kids packages with their prices', JSON.stringify(info.plans));

// the owner assigns the kids package from the panel: the lock lifts
await call(owner, 'aal2', `select api.admin_payment_manual('${kid}','u18-50-1m',null,'منحة من المالك') r`);
ok((await call(kid, 'aal1', `select api.me() r`)).locked === false, 'the owner assigning the kids package lifts the lock');

// it comes back when the package lapses
await db.query(`update app.subscriptions set expires_at = now() - interval '1 day' where user_id='${kid}'`);
ok((await call(kid, 'aal1', `select api.me() r`)).locked === true, 'the lock returns when the package expires');
ok((await call(kid, 'aal1', `select api.kids_lock_info() r`)).locked === true, 'and the lock page says so');

// a payment for the child lifts it again, and an adult buying premium is not affected by any of this
await call(owner, 'aal2', `select api.admin_payment_manual('${kid}','u18-70-1m','TRX-9') r`);
ok((await call(kid, 'aal1', `select api.me() r`)).locked === false, 'a recorded payment lifts it again');
await call(owner, 'aal2', `select api.admin_payment_manual('${adult}','adult-1m',null) r`);
ok((await call(adult, 'aal1', `select api.me() r`)).locked === false, 'an adult with a package stays unlocked');
t.done('t041');
