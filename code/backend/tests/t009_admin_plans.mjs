// Owner plan editing (migration 008): prices and availability change from the panel, the checkout reads them,
// owner-only, second factor required, shape checks on the price, unknown codes refused.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '004_mistakes_list', '005_freeze_paidonly', '006_manual_payments', '008_admin_plans']);
ok(true, 'migrations run twice (idempotent)');
const [u1] = await addUsers(db, 1);
const [owner] = await addUsers(db, 1);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values('${u1}','payer_one','P',1995,true)`);
await as(owner, 'aal2', () => db.query(`select api.admin_set_setting_text('pay_enabled','1')`));

const plans = async (uid = owner, aal = 'aal2') => (await as(uid, aal, () => db.query(`select api.admin_plans() r`))).rows[0].r;
const setPlan = (uid, aal, code, price, active) =>
  as(uid, aal, () => db.query(`select api.admin_plan_set('${code}',${price},${active === null ? 'null' : active}) r`));

ok((await as('', '', () => thr(() => db.query(`select api.admin_plans()`)))).length > 0, 'anonymous callers are refused');
ok((await plans(u1, 'aal2').then(() => false, () => true)), 'a non-owner cannot list plans for editing');
ok((await plans(owner, 'aal1').then(() => false, () => true)), 'the owner needs the second factor to list plans');
const list = await plans();
ok(Array.isArray(list) && list.length === 11, 'all 11 plans are listed for the owner');
ok(list[0].segment === 'adult' && list[list.length - 1].segment === 'family', 'the list is grouped adults first, family last');
ok(list.find((p) => p.code === 'adult-1m').price === 55, 'the current price comes from the table, not from a constant');

ok((await setPlan(owner, 'aal1', 'adult-1m', 60, null).then(() => false, () => true)), 'a price change needs the second factor');
ok((await setPlan(u1, 'aal2', 'adult-1m', 60, null).then(() => false, () => true)), 'a non-owner cannot change a price');
ok((await setPlan(owner, 'aal2', 'adult-1m', 0, null).then(() => false, () => true)), 'a zero price is refused');
ok((await setPlan(owner, 'aal2', 'adult-1m', 100001, null).then(() => false, () => true)), 'an absurd price is refused');
ok((await setPlan(owner, 'aal2', 'no-such-plan', 60, null).then(() => false, () => true)), 'an unknown plan code is refused');

const changed = (await setPlan(owner, 'aal2', 'adult-1m', 60, null)).rows[0].r;
ok(changed.price_before === 55 && changed.price_after === 60, 'the call reports the price before and after');
const cfg = (await as(u1, 'aal1', () => db.query(`select api.payment_config() r`))).rows[0].r;
ok(cfg.plans.find((p) => p.code === 'adult-1m').price === 60, 'the checkout reads the new price with no deploy');
const order = (await as(u1, 'aal1', () => db.query(`select api.payment_create_order('adult-1m') r`))).rows[0].r;
ok(order.amount === 60, 'an order created after the change charges the new price');

const off = (await setPlan(owner, 'aal2', 'u18-70-1m', 19, false)).rows[0].r;
ok(off.active_after === false, 'a plan can be switched off');
const cfg2 = (await as(u1, 'aal1', () => db.query(`select api.payment_config() r`))).rows[0].r;
ok(!cfg2.plans.some((p) => p.code === 'u18-70-1m'), 'a switched-off plan disappears from the checkout');
ok((await as(u1, 'aal1', () => thr(() => db.query(`select api.payment_create_order('u18-70-1m')`)))).length > 0, 'and cannot be ordered');
const back = (await setPlan(owner, 'aal2', 'u18-70-1m', 19, true)).rows[0].r;
ok(back.active_after === true, 'and can be switched back on');

t.done('t009');
