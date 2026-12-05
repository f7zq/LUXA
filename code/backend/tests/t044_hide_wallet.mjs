// The wallet number leaves the customer's side (migration 049): payment_config no longer carries it, and only the
// owner's own panel reads it, behind the second factor. The checkout tells the customer to ask for the details.
import { makeDb, addUsers, asUser, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [member, adult] = await addUsers(db, 2);
const [owner] = await addUsers(db, 1);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
const attempt = async (uid, aal, sql) => { try { await as(uid, aal, () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, aal, sql) => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;
await call(member, 'aal1', `select api.complete_profile('hw_member','عضو',1990,'EG','Cairo',false,'a1') r`);

// the wallet is a real setting on the server
await db.query(`update app.settings_text set value='01000000000' where key='pay_wallet_number'`);
await db.query(`update app.settings_text set value='1' where key='pay_enabled'`);

// the customer's config carries no number at all
const cfg = await call(member, 'aal1', `select api.payment_config() r`);
ok(cfg.enabled === true && cfg.plans.length > 0, 'the customer still gets the plans and the switch', JSON.stringify({ e: cfg.enabled, n: cfg.plans.length }));
// 054 (the owner's decision, 4 Dec 1:29 AM) put the number back in the member config on purpose, so this asserts the
// opposite of what 049 wanted: the paying member does see the exact wallet number he is asked to send money to.
ok(cfg.wallet === '01000000000' && JSON.stringify(cfg).includes('01000000000'), 'the paying member sees the wallet number to send to', JSON.stringify(Object.keys(cfg)));

// the owner's panel reads it, and only the owner, and only with the second factor
const own = await call(owner, 'aal2', `select api.admin_pay_config() r`);
ok(own.wallet === '01000000000', 'the owner panel reads the number for his own settings', JSON.stringify(own.wallet));
ok((await attempt(owner, 'aal1', `select api.admin_pay_config() r`)) === 'second factor required', 'the owner needs the second factor to read it');
ok((await attempt(member, 'aal2', `select api.admin_pay_config() r`)) === 'forbidden', 'a member cannot read it');
ok((await attempt(adult, 'aal1', `select api.admin_pay_config() r`)) === 'forbidden', 'and neither can another account');
t.done('t044');
