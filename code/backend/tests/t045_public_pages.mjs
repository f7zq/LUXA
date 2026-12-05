// The public Contact and Pricing pages (migration 050): the price list and the contact block are open, limited, and
// carry no wallet number; the owner edits the contact values like the other texts, with shape checks.
import { makeDb, addUsers, asUser, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [owner, member] = await addUsers(db, 2);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
const attempt = async (uid, aal, sql) => { try { await as(uid, aal, () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, aal, sql) => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;
await call(member, 'aal1', `select api.complete_profile('pp_member','عضو',1990,'EG','Cairo',false,'a1') r`);
await db.query(`update app.settings_text set value='01000000000' where key='pay_wallet_number'`);
await db.query(`update app.plans set active = false where code = 'adult-12m'`);

// the price list: active plans only, the real prices, no number
const prices = await call(member, 'aal1', `select api.public_plans() r`);
const codes = prices.plans.map((p) => p.code);
ok(codes.length > 0 && !codes.includes('adult-12m'), 'the price list shows the active plans only', JSON.stringify(codes));
ok(prices.plans.some((p) => p.code === 'adult-1m' && p.price === 49) && prices.plans.some((p) => p.code === 'u18-50-1m' && p.price === 28) && prices.plans.some((p) => p.code === 'family-1m' && p.price === 65),
  'the prices the owner set are the ones published', JSON.stringify(prices.plans.map((p) => [p.code, p.price])));
ok(!JSON.stringify(prices).includes('01000000000'), 'and the wallet number is not in the price list');

// the contact block: empty until the owner fills it, then exactly what he set
const before = await call(member, 'aal1', `select api.public_contact() r`);
ok(before.address === '' && before.phone === '' && before.email === '', 'the contact block starts empty, not invented', JSON.stringify(before));
ok((await attempt(member, 'aal1', `select api.admin_set_site_text('contact_phone','01000000000') r`)) === 'forbidden', 'a member cannot set the contact values');
ok((await attempt(owner, 'aal1', `select api.admin_set_site_text('contact_phone','01000000000') r`)) === 'second factor required', 'the owner needs the second factor to set them');
ok((await attempt(owner, 'aal2', `select api.admin_set_site_text('contact_phone','12') r`)) === 'bad phone', 'a short phone is refused');
ok((await attempt(owner, 'aal2', `select api.admin_set_site_text('contact_email','not-an-email') r`)) === 'bad email', 'a bad email is refused');
await call(owner, 'aal2', `select api.admin_set_site_text('contact_address','Test location, Egypt') r`);
await call(owner, 'aal2', `select api.admin_set_site_text('contact_phone','01000000000') r`);
await call(owner, 'aal2', `select api.admin_set_site_text('contact_email','hello@luxa.example') r`);
const after = await call(member, 'aal1', `select api.public_contact() r`);
ok(after.address === 'Test location, Egypt' && after.phone === '01000000000' && after.email === 'hello@luxa.example', 'the published contact block is exactly what the owner set', JSON.stringify(after));
ok((await call(owner, 'aal2', `select api.admin_site_settings() r`)).texts.contact_phone === '01000000000', 'and his settings panel reads the same values');
const audit = (await db.query(`select count(*)::int n from app.settings_audit where key like 'contact_%'`)).rows[0].n;
ok(audit === 3, 'each contact change is written in the settings log', String(audit));
// the open calls are limited, take no arguments, and never carry another member's data
let hammered = null;
for (let i = 0; i < 130; i += 1) {
  const err = await attempt(member, 'aal1', `select api.public_plans() r`);
  if (err) { hammered = err; break; }
}
ok(hammered === 'too many requests', 'the public price list stops a hammer', String(hammered));
ok((await attempt(member, 'aal1', `select api.public_plans('x') r`)) !== null, 'the public calls take no argument, so nothing can be aimed at another account');
const reply = JSON.stringify(await call(member, 'aal1', `select api.public_contact() r`));
ok(!reply.includes('@pp_') && !reply.includes('rt_'), 'the contact reply carries no member data at all', reply);
t.done('t045');
