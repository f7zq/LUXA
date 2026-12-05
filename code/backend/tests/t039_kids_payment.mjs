// The owner's rule (relayed 4 Dec 12:26 AM): a kids-mode account never starts a payment, the parent pays from his own
// account, and at confirm time the owner alone chooses which package the paid account lands on, kids or premium.
import { makeDb, addUsers, asUser, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [parent, kid, mod] = await addUsers(db, 3);
const [owner] = await addUsers(db, 1);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.roles(user_id,role) values('${mod}','moderator')`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${parent}','kp_parent','والد',1985,true,false),('${kid}','kp_kid','طفل',2014,true,true),('${mod}','kp_mod','مشرف',1990,true,false),('${owner}','kp_owner','المالك',1980,true,false)`);
await db.query(`update app.settings_text set value='1' where key='pay_enabled'`);
const attempt = async (uid, aal, sql) => { try { await as(uid, aal, () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, aal, sql) => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;

// the kid cannot pay, the parent can, and the target is the child
ok(/kids account cannot pay/.test(await attempt(kid, 'aal1', `select api.payment_create_order('u18-50-1m') r`) ?? ''), 'the child cannot start an order');
const order = await call(parent, 'aal1', `select api.payment_create_order('u18-50-1m','kp_kid') r`);
ok(order && order.amount === 28, 'the parent starts an order for the child, priced from the kids package', JSON.stringify(order));
ok((await attempt(parent, 'aal1', `select api.payment_create_order('adult-1m','kp_kid') r`)) === 'adult plans are for the payer account', 'and an adult package cannot be attached to a child at that step');

// only the owner decides, and only with the second factor
ok((await attempt(mod, 'aal2', `select api.admin_payment_confirm('${order.order}','adult-1m') r`)) === 'forbidden', 'a moderator cannot confirm an order');
ok((await attempt(owner, 'aal1', `select api.admin_payment_confirm('${order.order}','adult-1m') r`)) === 'second factor required', 'the owner needs the second factor');
ok((await attempt(owner, 'aal2', `select api.admin_payment_confirm('${order.order}','nope') r`)) === 'unknown plan', 'a package outside the list is refused');

// the owner picks premium for the child, and it lands on the child account
const done = await call(owner, 'aal2', `select api.admin_payment_confirm('${order.order}','adult-1m') r`);
ok(done.plan === 'adult-1m' && done.activated_for === kid, 'the owner confirms with premium and it lands on the child account', JSON.stringify(done));
const sub = (await db.query(`select plan_code, expires_at > now() as live from app.subscriptions where user_id='${kid}'`)).rows[0];
ok(sub.plan_code === 'adult-1m' && sub.live === true, 'the child holds a running premium subscription', JSON.stringify(sub));
const parentSub = (await db.query(`select count(*)::int n from app.subscriptions where user_id='${parent}'`)).rows[0].n;
ok(parentSub === 0, 'and the parent account is not given anything for paying');
ok((await attempt(owner, 'aal2', `select api.admin_payment_confirm('${order.order}','u18-50-1m') r`)) === 'already decided', 'the same order cannot be confirmed twice');

// without a choice the order package is used
const order2 = await call(parent, 'aal1', `select api.payment_create_order('u18-70-1m','kp_kid') r`);
const done2 = await call(owner, 'aal2', `select api.admin_payment_confirm('${order2.order}') r`);
ok(done2.plan === 'u18-70-1m', 'confirming without a choice keeps the package the parent paid for', JSON.stringify(done2));

// the child still looks plain even with premium: the supporter look stays off for kids
await as(kid, 'aal1', () => db.query(`select api.set_style('navy','green') r`));
ok((await call(parent, 'aal1', `select api.profile_style('kp_kid') r`)).frame === 'none', 'and the child profile keeps the plain look');
t.done('t039');
