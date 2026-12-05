import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker();
const all = (await import('node:fs')).readdirSync(new URL('../migrations/', import.meta.url))
  .filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort().map((f) => f.replace('.sql', ''));
const db = await makeDb(all);
const [owner, member] = await addUsers(db, 2);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.exec(`create schema storage; create table storage.objects(bucket_id text, name text, metadata jsonb);`);
const as = asUser(db);

const initial = (await as(owner, 'aal2', () => db.query(`select api.admin_resource_settings() r`))).rows[0].r;
t.ok('owner sees a 500 MB launch quota and both storage upload types start disabled', initial.quota_mb === 500 && !initial.chat_images_enabled && !initial.receipts_enabled);
t.ok('owner panel measures Supabase storage objects', initial.usage_tracked === true);
t.ok('ordinary members cannot read resource administration settings', await as(member, 'aal1', () => thr(() => db.query(`select api.admin_resource_settings()`))) !== null);
t.ok('ordinary members cannot change resource settings', await as(member, 'aal1', () => thr(() => db.query(`select api.admin_resource_set('quota_mb','600')`))) !== null);
t.ok('owner must use second-factor verification before changing resource settings', await as(owner, 'aal1', () => thr(() => db.query(`select api.admin_resource_set('chat_images_enabled','true')`))) !== null);

await as(owner, 'aal2', () => db.query(`select api.admin_resource_set('chat_images_enabled','true')`));
t.ok('direct storage writes are denied when no upload reservation exists', (await as(member, 'aal1', () => db.query(`select api.resource_storage_may_upload('chat-images','${member}/11111111-1111-4111-8111-111111111111.jpg','{\"size\":\"1000\"}'::jsonb) r`))).rows[0].r === false);
const userPath = `${member}/11111111-1111-4111-8111-111111111111.jpg`;
await db.query(`insert into storage.objects(bucket_id,name,metadata) values('other','existing.bin','{"size":"522190848"}')`);
const allowed = (await as(member, 'aal1', () => db.query(`select api.resource_upload_reserve('chat_image',2097152,'${userPath}') r`))).rows[0].r;
t.ok('an upload exactly filling the remaining 2 MB is reserved', allowed.allowed === true && typeof allowed.reservation === 'string');
t.ok('storage RLS accepts only the exact reserved path and byte size', (await as(member, 'aal1', () => db.query(`select api.resource_storage_may_upload('chat-images','${userPath}','{\"size\":\"2097152\"}'::jsonb) r`))).rows[0].r === true);
t.ok('storage RLS rejects a size larger than the reservation', (await as(member, 'aal1', () => db.query(`select api.resource_storage_may_upload('chat-images','${userPath}','{\"size\":\"2097153\"}'::jsonb) r`))).rows[0].r === false);
const full = (await as(member, 'aal1', () => db.query(`select api.resource_upload_reserve('chat_image',1,'${member}/22222222-2222-4222-8222-222222222222.jpg') r`))).rows[0].r;
t.ok('a concurrent upload cannot spend bytes already reserved by another upload', full.allowed === false && full.reason === 'quota');
const usage = (await as(owner, 'aal2', () => db.query(`select api.admin_resource_settings() r`))).rows[0].r;
t.ok('the owner usage total includes outstanding upload reservations', usage.used_bytes === 524288000 && usage.reserved_bytes === 2097152);
await as(member, 'aal1', () => db.query(`select api.resource_upload_finish('${allowed.reservation}')`));
t.ok('the storage write authorization disappears when its reservation is released', (await as(member, 'aal1', () => db.query(`select api.resource_storage_may_upload('chat-images','${userPath}','{\"size\":\"2097152\"}'::jsonb) r`))).rows[0].r === false);
const afterFinish = (await as(owner, 'aal2', () => db.query(`select api.admin_resource_settings() r`))).rows[0].r;
t.ok('finishing an upload releases its reservation', afterFinish.used_bytes === 522190848 && afterFinish.reserved_bytes === 0);

const receiptOff = (await as(member, 'aal1', () => db.query(`select api.resource_upload_reserve('receipt',1000,'${member}/33333333-3333-4333-8333-333333333333.png') r`))).rows[0].r;
t.ok('payment receipts are blocked while their feature switch is off', receiptOff.allowed === false && receiptOff.reason === 'disabled');
await as(owner, 'aal2', () => db.query(`select api.admin_resource_set('receipts_enabled','true')`));
const invalidOrder = (await as(member, 'aal1', () => db.query(`select api.resource_upload_reserve('receipt',1000,'${member}/33333333-3333-4333-8333-333333333333.png') r`))).rows[0].r;
t.ok('receipt reservations require a pending order owned by the uploader', invalidOrder.allowed === false && invalidOrder.reason === 'invalid_order');
const tooBig = (await as(member, 'aal1', () => db.query(`select api.resource_upload_reserve('receipt',5242881,'${member}/33333333-3333-4333-8333-333333333333.png') r`))).rows[0].r;
t.ok('receipt uploads remain capped at 5 MB', tooBig.allowed === false && tooBig.reason === 'too_big');

await db.exec(`drop schema storage cascade`);
const untracked = (await as(member, 'aal1', () => db.query(`select api.resource_upload_reserve('chat_image',1000,'${member}/44444444-4444-4444-8444-444444444444.jpg') r`))).rows[0].r;
t.ok('uploads fail closed when actual storage usage cannot be measured', untracked.allowed === false && untracked.reason === 'usage_unavailable');
t.ok('the owner cannot enable storage uploads without a measurable storage provider', await as(owner, 'aal2', () => thr(() => db.query(`select api.admin_resource_set('chat_images_enabled','true')`))) !== null);

process.exit(t.done('t081'));
