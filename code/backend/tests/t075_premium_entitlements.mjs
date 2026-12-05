// Premium entitlements: active subscribers bypass free product quotas, while abuse controls and owner-only capacity
// switching remain in place. The site capacity switch is an application setting, not a provider-quota bypass.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = (await import('node:fs')).readdirSync(new URL('../migrations/', import.meta.url))
  .filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort().map((f) => f.replace('.sql', ''));
const db = await makeDb(all);
const [free, paid, owner] = await addUsers(db, 3);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,created_at) values
 ('${free}','free_user','Free',1995,true,now()-interval '30 days'),
 ('${paid}','paid_user','Paid',1995,true,now()-interval '30 days'),
 ('${owner}','owner_user','Owner',1990,true,now()-interval '30 days')`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.rules_accept(user_id) values('${free}'),('${paid}')`);
await db.query(`insert into app.subscriptions(user_id,plan_code,started_at,expires_at) values('${paid}','adult-1m',now(),now()+interval '30 days')`);
await db.query(`insert into app.settings(key,value) values('posts_per_day',1) on conflict(key) do update set value=1`);
const as = asUser(db);
const post = (u, body) => as(u, 'aal1', () => db.query(`select api.post_create('${body}') r`));
await post(free, 'Free first post');
ok(await as(free, 'aal1', () => thr(() => db.query(`select api.post_create('Free second post')`))) !== null,
  'free member remains subject to the daily post quota');
await post(paid, 'Premium first post');
await post(paid, 'Premium second post');
await as(paid, 'aal1', async () => { for (let i=0;i<4;i++) await db.query(`select api.suggestion_add('Premium idea ${i}')`); });
ok((await db.query(`select count(*)::int n from app.suggestions where author='${paid}'`)).rows[0].n === 4,
  'premium member bypasses the free daily suggestion quota');
await as(free, 'aal1', async () => { for (let i=0;i<3;i++) await db.query(`select api.suggestion_add('Free idea ${i}')`); });
ok(await as(free, 'aal1', () => thr(() => db.query(`select api.suggestion_add('Free idea fourth')`))) !== null,
  'free member remains subject to the daily suggestion quota');
ok((await db.query(`select count(*)::int n from app.posts where author='${paid}'`)).rows[0].n === 2,
  'active premium member bypasses the free daily post quota');
const ent = (await as(paid, 'aal1', () => db.query(`select api.my_entitlements() r`))).rows[0].r;
ok(ent.tier === 'premium' && ent.premium === true && ent.daily_post_limit === null && ent.free_product_quotas_bypassed,
  'the server returns premium entitlements for an active subscription');
const freeEnt = (await as(free, 'aal1', () => db.query(`select api.my_entitlements() r`))).rows[0].r;
ok(freeEnt.tier === 'free' && freeEnt.daily_post_limit === 1 && !freeEnt.free_product_quotas_bypassed,
  'free members retain the configured free quota');
ok((await as(free, 'aal1', () => thr(() => db.query(`select api.admin_capacity_set('expanded')`)))) !== null,
  'ordinary members cannot change site capacity mode');
ok((await as(owner, 'aal1', () => thr(() => db.query(`select api.admin_capacity_set('expanded')`)))) !== null,
  'owner must complete second-factor verification before switching capacity');
const expanded = (await as(owner, 'aal2', () => db.query(`select api.admin_capacity_set('expanded') r`))).rows[0].r;
ok(expanded.mode === 'expanded', 'owner can switch to expanded mode after provider upgrade');
const expandedEnt = (await as(free, 'aal1', () => db.query(`select api.my_entitlements() r`))).rows[0].r;
ok(expandedEnt.tier === 'free' && expandedEnt.free_product_quotas_bypassed && expandedEnt.daily_post_limit === null,
  'expanded site capacity removes free product quotas without changing the member subscription tier');
await as(free, 'aal1', async () => { for (let i=0;i<2;i++) await db.query(`select api.post_create('Free post in expanded mode ${i}')`); });
const mode = (await as(owner, 'aal2', () => db.query(`select api.admin_capacity_mode() r`))).rows[0].r;
ok(mode.mode === 'expanded', 'owner panel reads the current site capacity mode');
ok((await as(owner, 'aal2', () => thr(() => db.query(`select api.admin_capacity_set('unlimited')`)))) !== null,
  'unknown capacity modes are rejected');
console.log(`# t075: ${t.passed} passed, ${t.fail} failed`);
process.exit(t.fail ? 1 : 0);
