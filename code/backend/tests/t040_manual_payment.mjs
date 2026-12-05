// The owner records a manual transfer himself (migration 045): find the account by name or email, pick the package,
// write the reference, confirm, and the package lands on that account even when it is a child's.
import { makeDb, addUsers, asUser, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [kid, adult, other] = await addUsers(db, 3);
const [owner, admin] = await addUsers(db, 2);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.roles(user_id,role) values('${admin}','admin')`);
await db.query(`update auth.users set email='father@example.com' where id='${adult}'`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${kid}','mp_kid','سارة',2014,true,true),('${adult}','mp_adult','أحمد',1985,true,false),
  ('${other}','mp_other','منى',1990,true,false),('${owner}','mp_owner','المالك',1980,true,false),('${admin}','mp_admin','أدمن',1985,true,false)`);
const attempt = async (uid, aal, sql) => { try { await as(uid, aal, () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, aal, sql) => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;

// finding the account
ok((await attempt(other, 'aal1', `select api.admin_find_user('سارة') r`)) === 'forbidden', 'a plain member cannot search the accounts');
ok((await attempt(owner, 'aal1', `select api.admin_find_user('سارة') r`)) === 'second factor required', 'the owner needs the second factor to search');
ok((await attempt(owner, 'aal2', `select api.admin_find_user('s') r`)) === 'search too short', 'a one letter search is refused');
const byName = await call(owner, 'aal2', `select api.admin_find_user('سارة') r`);
ok(byName.length === 1 && byName[0].username === 'mp_kid' && byName[0].kids === true, 'the child is found by name and marked as a child', JSON.stringify(byName));
const byMail = await call(owner, 'aal2', `select api.admin_find_user('father@example.com') r`);
ok(byMail.length === 1 && byMail[0].username === 'mp_adult', 'the account is found by email too', JSON.stringify(byMail));

// recording the transfer
ok((await attempt(admin, 'aal2', `select api.admin_payment_manual('${kid}','adult-1m','TRX-1') r`)) === 'forbidden', 'an admin cannot record a payment, only the owner');
ok((await attempt(owner, 'aal2', `select api.admin_payment_manual('${kid}','nope','TRX-1') r`)) === 'unknown plan', 'an unknown package is refused');
ok((await attempt(owner, 'aal2', `select api.admin_payment_manual('00000000-0000-0000-0000-000000000009','adult-1m','TRX-1') r`)) === 'unknown account', 'an account that is not there is refused');
const paid = await call(owner, 'aal2', `select api.admin_payment_manual('${kid}','adult-12m','TRX-2026-77','تحويل فودافون كاش') r`);
ok(paid.for === 'mp_kid' && paid.plan === 'adult-12m' && paid.months === 12, 'the owner records a year of premium for the child', JSON.stringify(paid));
const sub = (await db.query(`select plan_code, expires_at > now() + interval '300 days' as year from app.subscriptions where user_id='${kid}'`)).rows[0];
ok(sub.plan_code === 'adult-12m' && sub.year === true, 'the child holds the subscription, and it is a year long', JSON.stringify(sub));
const row = (await db.query(`select status, provider_ref, amount_egp, decided_by from app.payment_orders where id='${paid.order}'`)).rows[0];
ok(row.status === 'confirmed' && row.provider_ref === 'TRX-2026-77' && row.amount_egp === 549 && row.decided_by === owner, 'the order is recorded as confirmed with the transfer reference and the package price', JSON.stringify(row));
const events = (await db.query(`select action from app.payment_events where order_id='${paid.order}' order by id`)).rows.map((r) => r.action);
ok(events.includes('created') && events.includes('confirmed') && events.includes('activated'), 'the order history shows it was created, confirmed and activated', events.join(','));
ok((await attempt(owner, 'aal2', `select api.admin_payment_manual('${other}','adult-1m','TRX-2026-77') r`)) === 'this reference is already used', 'the same transfer reference cannot be used twice');

// a kids package on a child, and a second month stacks instead of replacing
const month = await call(owner, 'aal2', `select api.admin_payment_manual('${kid}','u18-70-1m',null) r`);
ok(month.plan === 'u18-70-1m' && month.price === 19, 'the owner can record a kids package for the child', JSON.stringify(month));
const before = (await db.query(`select expires_at from app.subscriptions where user_id='${kid}'`)).rows[0].expires_at;
await call(owner, 'aal2', `select api.admin_payment_manual('${kid}','u18-70-1m',null) r`);
const after = (await db.query(`select expires_at from app.subscriptions where user_id='${kid}'`)).rows[0].expires_at;
ok(new Date(after) - new Date(before) > 25 * 86400000, 'a second payment adds a month instead of replacing the year', `${before} -> ${after}`);
t.done('t040');
