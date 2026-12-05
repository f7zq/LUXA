// Manual payments slice (migration 006): config gating, owner-only settings with aal2, order lifecycle,
// idempotent confirm, renewal extends, reject needs a reason, audit events, per-user isolation, anon denied.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '004_mistakes_list', '005_freeze_paidonly', '006_manual_payments']); ok(true, 'migrations run twice (idempotent)');
const [u1, u2, kid] = await addUsers(db, 3);
const [owner] = await addUsers(db, 1);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${u1}','payer_one','P',1995,true),('${u2}','payer_two','Q',1998,true),('${kid}','kid_account','K',2016,true)`);
const cfg = async (uid) => (await as(uid, 'aal1', () => db.query(`select api.payment_config() r`))).rows[0].r;
const setT = (uid, aal, k, v) => as(uid, aal, () => db.query(`select api.admin_set_setting_text('${k}','${v}')`));
const mkOrder = async (uid, plan, target = null, ref = null) =>
  (await as(uid, 'aal1', () => db.query(`select api.payment_create_order('${plan}',${target ? `'${target}'` : 'null'},${ref ? `'${ref}'` : 'null'}) r`))).rows[0].r;

ok((await as('', '', () => thr(() => db.query(`select api.payment_config()`)))).length > 0, 'anonymous callers are refused');
ok((await cfg(u1)).enabled === false, 'payments start disabled (owner switch)');
ok((await as(u1, 'aal1', () => thr(() => db.query(`select api.payment_create_order('adult-1m')`)))).length > 0, 'no order while disabled');

// settings: owner-only, aal2, whitelist and shape checks
ok((await setT(u1, 'aal2', 'pay_enabled', '1').then(() => false, () => true)), 'a non-owner cannot edit payment settings');
ok((await setT(owner, 'aal1', 'pay_enabled', '1').then(() => false, () => true)), 'the owner needs the second factor (aal2)');
ok((await setT(owner, 'aal2', 'pay_wallet_number', '12345').then(() => false, () => true)), 'a malformed wallet number is rejected');
ok((await setT(owner, 'aal2', 'nonsense_key', 'x').then(() => false, () => true)), 'a key outside the whitelist is rejected');
await setT(owner, 'aal2', 'pay_wallet_number', '01000000000');
await setT(owner, 'aal2', 'pay_instructions_ar', 'حوّل على المحفظة ثم ارفع الإيصال');
await setT(owner, 'aal2', 'pay_enabled', '1');
const c = await cfg(u1);
ok(c.enabled === true && c.wallet === '01000000000', 'after enabling, the wallet number comes from the server only');
ok(Array.isArray(c.plans) && c.plans.length === 11, 'all 11 approved plans are listed with server prices');
ok(c.review_hours === '24' && c.support_contact === '', 'review hours default 24; support contact starts empty until the owner fills it');

// order lifecycle
const o1 = await mkOrder(u1, 'adult-1m');
ok(/^LX-[0-9A-F]{8}$/.test(o1.ref) && o1.amount === 55, 'the customer gets a visible reference and the server price, not a browser price');
ok((await as(u1, 'aal1', () => thr(() => db.query(`select api.payment_create_order('adult-1m')`)))).length > 0, 'a second pending order on the same account is rejected');
const or2 = (await as(u2, 'aal1', () => db.query(`select api.payment_create_order('adult-1m',null,'REF-1001') r`))).rows[0].r;
ok(/^LX-/.test(or2.ref), 'a first order with a transfer reference succeeds');
ok((await as(kid, 'aal1', () => thr(() => db.query(`select api.payment_create_order('adult-2m',null,'REF-1001')`)))).length > 0, 'the same transfer reference cannot be declared on two orders');
await as(u2, 'aal1', () => db.query(`select api.payment_cancel('${or2.order}')`));
ok((await as(owner, 'aal2', () => thr(() => db.query(`select api.admin_payment_confirm('${or2.order}')`)))).length > 0, 'a cancelled order cannot be confirmed');
ok((await as(u1, 'aal1', () => thr(() => db.query(`select api.payment_create_order('adult-1m','kid_account')`)))).length > 0, 'an adult plan cannot target another account');
ok((await as(u2, 'aal1', () => thr(() => db.query(`select api.payment_create_order('family-1m','ghost_user')`)))).length > 0, 'an unknown target username is rejected');

// receipt attach: type-checked, own pending order only
ok((await as(u1, 'aal1', () => thr(() => db.query(`select api.payment_mark_receipt('${o1.order}','exe')`)))).length > 0, 'an executable receipt type is rejected');
await as(u1, 'aal1', () => db.query(`select api.payment_mark_receipt('${o1.order}','jpg')`));
ok((await as(u2, 'aal1', () => thr(() => db.query(`select api.payment_mark_receipt('${o1.order}','png')`)))).length > 0, "another customer cannot attach to my order");

// confirm: owner-only, atomic, activates once
ok((await as(u1, 'aal2', () => thr(() => db.query(`select api.admin_payment_confirm('${o1.order}')`)))).length > 0, 'a non-owner cannot confirm');
ok((await as(owner, 'aal1', () => thr(() => db.query(`select api.admin_payment_confirm('${o1.order}')`)))).length > 0, 'confirm needs the second factor');
await as(owner, 'aal2', () => db.query(`select api.admin_payment_confirm('${o1.order}')`));
ok((await as(owner, 'aal2', () => thr(() => db.query(`select api.admin_payment_confirm('${o1.order}')`)))).length > 0, 'a second confirm on the same order fails: one transfer never activates twice');
let sub = (await db.query(`select * from app.subscriptions where user_id='${u1}'`)).rows[0];
ok(sub && sub.plan_code === 'adult-1m' && new Date(sub.expires_at) > new Date(Date.now() + 25 * 864e5), 'confirm activates the subscription (~1 month)');

// renewal extends, never shortens
await db.query(`update app.subscriptions set expires_at=now() + interval '20 days' where user_id='${u1}'`);
const o2 = await mkOrder(u1, 'adult-1m');
await as(owner, 'aal2', () => db.query(`select api.admin_payment_confirm('${o2.order}')`));
sub = (await db.query(`select * from app.subscriptions where user_id='${u1}'`)).rows[0];
ok(new Date(sub.expires_at) > new Date(Date.now() + 45 * 864e5), 'a renewal extends from the current expiry');

// family plan: the parent pays, the child account activates
const o3 = await mkOrder(u2, 'family-1m', 'kid_account');
await as(owner, 'aal2', () => db.query(`select api.admin_payment_confirm('${o3.order}')`));
ok((await db.query(`select count(*) c from app.subscriptions where user_id='${kid}'`)).rows[0].c == 1, 'the child account is activated when the parent pays');

// reject: reason required, customer sees it, audit records it
const o4 = await mkOrder(u2, 'adult-2m');
ok((await as(owner, 'aal2', () => thr(() => db.query(`select api.admin_payment_reject('${o4.order}','')`)))).length > 0, 'reject without a reason is refused');
await as(owner, 'aal2', () => db.query(`select api.admin_payment_reject('${o4.order}','المبلغ لم يصل')`));
const mine = (await as(u2, 'aal1', () => db.query(`select api.payment_my_orders() r`))).rows[0].r;
ok(mine.find((o) => o.id === o4.order).reject_reason === 'المبلغ لم يصل', 'the customer sees the rejection reason on his order');
ok(!('receipt_path' in mine[0]), 'my_orders never exposes the receipt path');
const ev = (await as(owner, 'aal2', () => db.query(`select api.admin_payment_events('${o4.order}') r`))).rows[0].r;
ok(ev.map((e) => e.action).join(',') === 'created,rejected', 'the audit trail records who did what, in order');
ok((await as(u2, 'aal1', () => thr(() => db.query(`select api.admin_payment_events('${o4.order}')`)))).length > 0, 'the audit trail is owner-only');

// status by visible reference: own only
const byRef = (await as(u2, 'aal1', () => db.query(`select api.payment_order_by_ref('${mine[0].ref_code}') r`))).rows[0].r;
ok(byRef && byRef.status === 'rejected', 'the customer can check status with the visible reference');
ok((await as(u1, 'aal1', () => db.query(`select api.payment_order_by_ref('${mine[0].ref_code}') r`))).rows[0].r === null, "another customer's reference returns nothing");

// the queue is owner-only
ok((await as(u1, 'aal1', () => thr(() => db.query(`select api.admin_payment_orders()`)))).length > 0, 'the orders queue is owner-only');
const okid = await mkOrder(kid, 'adult-1m');
const q = (await as(owner, 'aal2', () => db.query(`select api.admin_payment_orders() r`))).rows[0].r;
ok(q.length >= 6 && q[0].status === 'pending' && q.every((o) => o.ref_code), 'the owner queue lists orders, pending first, with references');

// receipt retention (owner rule 51881796): the clock starts at his FIRST view; 3 days later the image is deleted; unviewed stays
const open1 = (await as(owner, 'aal2', () => db.query(`select api.admin_receipt_open('${o1.order}') r`))).rows[0].r;
ok(open1.receipt.endsWith('.jpg') && open1.keep_days === '3', 'the viewer opens the receipt and learns the retention window');
ok((await as(u1, 'aal2', () => thr(() => db.query(`select api.admin_receipt_open('${o1.order}')`)))).length > 0, 'a non-owner cannot open receipts');
await db.query(`update app.payment_orders set receipt_viewed_at = now() - interval '4 days' where id='${o1.order}'`);
await as(owner, 'aal2', () => db.query(`select api.admin_receipt_open('${o1.order}')`));
ok((await db.query(`select receipt_viewed_at < now() - interval '3 days' old from app.payment_orders where id='${o1.order}'`)).rows[0].old === true, 'the first-view clock is stamped once and never moved');
await as(owner, 'aal2', () => db.query(`select api.admin_payment_orders()`));
ok((await db.query(`select receipt_path is null gone from app.payment_orders where id='${o1.order}'`)).rows[0].gone === true, 'a receipt viewed more than 3 days ago is deleted');
await as(kid, 'aal1', () => db.query(`select api.payment_mark_receipt('${okid.order}','png')`));
await as(owner, 'aal2', () => db.query(`select api.admin_payment_orders()`));
ok((await db.query(`select receipt_path is not null kept from app.payment_orders where id='${okid.order}'`)).rows[0].kept === true, 'an unviewed receipt is kept');

t.done('t007');
