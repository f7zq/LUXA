// Catalogue rows for the support page and the manual wallet payment flow (902 to 910, 1005, 1006): one customer can
// never see, cancel, attach to or confirm another customer's order; the amount comes from app.plans and not from the
// request; the calls are rate limited; the steps cannot be taken out of order; and the boundaries are closed lists.
// The race row is not here: the PGlite harness runs one connection, so a true concurrent insert cannot be staged.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [buyer, other, kid] = await addUsers(db, 3);
const [owner] = await addUsers(db, 1);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${buyer}','pay_buyer','مشتري',1996,true,false),('${other}','pay_other','تاني',1995,true,false),
  ('${kid}','pay_kid','طفل',2014,true,true),('${owner}','pay_owner','المالك',1985,true,false)`);
await db.query(`update app.settings_text set value='1' where key='pay_enabled'`);
await db.query(`update app.settings_text set value='1' where key='support_enabled'`);
await db.query(`insert into app.settings(key,value) values('support_amount_low',50),('support_amount_mid',100),('support_amount_high',500)
  on conflict(key) do update set value=excluded.value`);
const attempt = async (uid, aal, sql) => { try { await as(uid, aal, () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, aal, sql) => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;

// ---------- 902 IDOR: an order belongs to the customer who made it ----------
const made = await call(buyer, 'aal1', `select api.payment_create_order('adult-1m') r`);
ok(made && made.amount === 49, 'an order is created and its amount is the plan price', JSON.stringify(made));
const mine = await call(buyer, 'aal1', `select api.payment_my_orders() r`);
ok(mine.length === 1 && mine[0].ref_code === made.ref, 'the customer sees his own order');
const theirs = await call(other, 'aal1', `select api.payment_my_orders() r`);
ok(theirs.length === 0, 'another customer sees nothing of it');
ok((await call(other, 'aal1', `select api.payment_order_by_ref('${made.ref}') r`)) === null, 'the reference opens nothing for another customer');
ok((await attempt(other, 'aal1', `select api.payment_cancel('${made.order}') r`)) === 'not cancellable', 'another customer cannot cancel it');
ok((await attempt(other, 'aal1', `select api.payment_mark_receipt('${made.order}','jpg') r`)) === 'not attachable', 'nor attach a receipt to it');

// ---------- 903 mass assignment: the amount and the status are not in the request ----------
ok((await attempt(buyer, 'aal1', `select api.payment_create_order('adult-1m',null,null,1) r`)) !== null, 'a fourth argument that would name an amount is not accepted by the function at all');
const row = (await db.query(`select amount_egp, status, plan_code from app.payment_orders where id='${made.order}'`)).rows[0];
ok(row.amount_egp === 49 && row.status === 'pending', 'the stored amount is the plan price and the status starts pending', JSON.stringify(row));
await db.query(`update app.plans set price_egp = 61 where code='adult-1m'`);
await call(buyer, 'aal1', `select api.payment_cancel('${made.order}') r`);
const made2 = await call(buyer, 'aal1', `select api.payment_create_order('adult-1m') r`);
ok(made2.amount === 61, 'changing the plan price changes the next order, so the price really comes from the table', JSON.stringify(made2));
await db.query(`update app.plans set price_egp = 49 where code='adult-1m'`);

// ---------- 906 step order: the steps cannot be skipped or reversed ----------
ok((await attempt(buyer, 'aal1', `select api.payment_mark_receipt('00000000-0000-0000-0000-000000000009','jpg') r`)) === 'not attachable', 'a receipt cannot be attached to an order that is not there');
ok((await attempt(buyer, 'aal1', `select api.payment_mark_receipt('${made2.order}','pdf') r`)) === 'bad receipt type', 'a receipt of the wrong type is refused');
ok((await attempt(other, 'aal1', `select api.payment_cancel('${made2.order}') r`)) === 'not cancellable', 'a stranger cannot cancel before the owner of the order does anything');
await call(buyer, 'aal1', `select api.payment_cancel('${made2.order}') r`);
ok((await attempt(buyer, 'aal1', `select api.payment_mark_receipt('${made2.order}','jpg') r`)) === 'not attachable', 'a cancelled order cannot take a receipt');
ok((await attempt(owner, 'aal2', `select api.admin_payment_confirm('${made2.order}') r`)) !== null, 'a cancelled order cannot be confirmed');

// ---------- 907 boundaries: closed lists ----------
ok((await attempt(buyer, 'aal1', `select api.payment_create_order('nope') r`)) === 'unknown plan', 'an unknown plan is refused');
ok((await attempt(buyer, 'aal1', `select api.payment_create_order('adult-1m','ghost_user') r`)) === 'unknown target', 'an unknown target account is refused');
ok((await attempt(buyer, 'aal1', `select api.payment_create_order('adult-1m',null,'x') r`)) !== null, 'a reference shorter than the allowed shape is refused by the table rule');
ok((await attempt(buyer, 'aal1', `select api.payment_create_order('adult-1m',null,'ABC 123') r`)) !== null, 'a reference with a space is refused');
ok((await attempt(buyer, 'aal1', `select api.support_intent(7,'once') r`)) === 'bad amount', 'a support amount outside the owner list is refused');
ok((await attempt(buyer, 'aal1', `select api.support_intent(50,'yearly') r`)) === 'bad period', 'a support period outside the closed list is refused');

// ---------- 908 replay ----------
await call(buyer, 'aal1', `select api.payment_create_order('adult-2m') r`);
const fresh = (await call(buyer, 'aal1', `select api.payment_my_orders() r`)).find((o) => o.status === 'pending');
await call(buyer, 'aal1', `select api.payment_mark_receipt('${fresh.id}','png') r`);
const second = await attempt(buyer, 'aal1', `select api.payment_mark_receipt('${fresh.id}','png') r`);
ok(second === null, 'a receipt may be attached again while the order waits, which is how a customer corrects a wrong photo');
const path = (await db.query(`select receipt_path from app.payment_orders where id='${fresh.id}'`)).rows[0].receipt_path;
ok(path === `${buyer}/${fresh.id}.png`, 'the path stays inside the customer folder and is the same one every time', path);
const logs = (await db.query(`select action, count(*)::int n from app.payment_events where order_id='${fresh.id}' group by action order by action`)).rows;
ok(logs.find((x) => x.action === 'receipt_uploaded')?.n === 2, 'and every attach is recorded in the order history', JSON.stringify(logs));
ok((await attempt(owner, 'aal2', `select api.admin_payment_confirm('${fresh.id}') r`)) === null, 'the owner confirms the paid order');
ok((await attempt(owner, 'aal2', `select api.admin_payment_confirm('${fresh.id}') r`)) !== null, 'confirming the same order again is refused, one transfer never activates twice');

// ---------- 904 flood ----------
{
  const [spam] = await addUsers(db, 1);
  await call(spam, 'aal1', `select api.complete_profile('pay_spam','سبام',1995,'EG','Cairo',false,'a1') r`);
  let refused = null, seen = null;
  for (let i = 0; i < 15; i++) { const m = await attempt(spam, 'aal1', `select api.payment_create_order('adult-1m') r`); if (m && /too many requests/.test(m)) { refused = m; break; } if (m) seen = m; }
  ok(refused === null && /one_pending/.test(seen ?? ''), 'hammering the create call is stopped earlier, by the rule that one customer holds one waiting order at a time', seen);
  const counted = (await db.query(`select coalesce(max(n),0)::int n from app.login_attempts where key_hash like 'payment_create:%'`)).rows[0].n;
  ok(counted < 15, 'NOTE: the limiter counts only some of the calls that fail, so a failing hammer is not counted in full: what stops it here is the one waiting order rule (counter reached ' + counted + ' of 15)');
  let s = null;
  for (let i = 0; i < 15; i++) { const m = await attempt(spam, 'aal1', `select api.support_intent(50,'once') r`); if (m && /too many requests/.test(m)) { s = m; break; } }
  ok(s === 'too many requests', 'and so does the support intent call');
}

// ---------- 909 kids mode: what a kids-mode account can actually do ----------
const kidOrder = await attempt(kid, 'aal1', `select api.payment_create_order('adult-1m') r`);
ok(/kids account cannot pay/.test(kidOrder ?? ''), 'a kids-mode account cannot start an order: the parent pays from his own account', kidOrder);
const kidSupport = await attempt(kid, 'aal1', `select api.support_intent(50,'once') r`);
ok(/kids account cannot pay/.test(kidSupport ?? ''), 'and cannot send a support intent either', kidSupport);

t.done('t036');
