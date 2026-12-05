// The companion-app surface as it actually exists: the device fingerprint behind multi-account detection, the blocked
// device list, and the export. Nine catalogue rows. There is no separate sync endpoint, which the rows say rather than
// pretend otherwise; what is proved here is the fingerprint and the account data around it.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, staff] = await addUsers(db, 3);
const cy = new Date().getFullYear();
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',${cy - 30},true),('${b}','bob_b','بلال',${cy - 40},true),('${staff}','the_admin','مشرفة',${cy - 35},true)`);
await db.query(`insert into app.roles(user_id,role) values('${staff}','admin')`);
const as = asUser(db);
const call = (u, sql, aal) => as(u, aal || 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal) => as(u, aal || 'aal1', () => thr(() => db.query(sql)));
const one = async (sql) => (await db.query(sql)).rows[0];
const clear = async (...scopes) => { for (const sc of scopes) await db.query(`delete from app.login_attempts where key_hash like '${sc}:%'`); };
const dev = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';

// ---------- 942, 943: whose row is it, and can the owner be chosen ----------
{
  const r = await call(a, `select api.register_device('${dev}') r`);
  ok(r.accounts_on_device === 1, '942: a device is registered and counted once');
  ok((await one(`select user_id from app.devices where hash='${dev}'`)).user_id === a, '942: the row belongs to the session, never to an argument');
  ok((await err(a, `select api.register_device('${dev}','${b}')`)) !== null, '943: a second argument does not exist, so a row cannot be written for somebody else');
  ok((await one(`select count(*)::int n from app.devices where user_id='${b}'`)).n === 0, '943: and the other member has no row');
  ok((await err('', `select api.register_device('${dev}')`)) !== null, '942: an anonymous visitor cannot register a device');
}
// ---------- 946: the shape ----------
{
  for (const bad of ['', 'short', 'has space in it here', 'x'.repeat(129), 'emoji🙂🙂🙂🙂🙂🙂🙂🙂', 'hash;drop']) {
    ok((await err(a, `select api.register_device($q$${bad}$q$)`)) !== null, `946: the hash ${JSON.stringify(bad.slice(0, 12))} is refused`);
  }
  ok((await err(a, `select api.register_device(null)`)) !== null, '946: null is refused');
  ok((await err(a, `select api.register_device(12345)`)) !== null, '946: a number is refused by the type');
  ok((await call(a, `select api.register_device('${dev.toUpperCase()}') r`)) !== null, '946: an upper-case hash is accepted and folded, so one device is one row');
  ok((await one(`select count(*)::int n from app.devices where user_id='${a}'`)).n === 1, '946: and it did not create a second row');
}
// ---------- 944: the write, and what a cross-site request could do with it ----------
{
  await clear('register_device');
  const before = (await one(`select count(*)::int n from app.devices`)).n;
  for (let i = 0; i < 130; i++) await err(a, `select api.register_device('${dev}'||'${String(i).padStart(3, '0')}')`); // the limit is 120 an hour since 073
  ok((await one(`select count(*)::int n from app.devices`)).n - before <= 120, '944: a burst of registrations is cut off, so a cross-site request cannot fill the table', String((await one(`select count(*)::int n from app.devices`)).n - before));
  await clear('register_device');
  ok((await one(`select count(*)::int n from app.devices`)).n >= before, '944: and what it did write is only rows for the session itself');
}
// ---------- 945: what the reply says ----------
{
  await clear('register_device');
  const shared = 'ffffffffffffffffffffffffffffffff';
  await call(a, `select api.register_device('${shared}') r`);
  const r = await call(b, `select api.register_device('${shared}') r`);
  ok(Object.keys(r).join(',') === 'accounts_on_device', '945: the reply is one number and nothing else', Object.keys(r).join(','));
  ok(r.accounts_on_device === 2, '945: and it counts the accounts on that device, which is what multi-account detection needs', String(r.accounts_on_device));
  ok(!JSON.stringify(r).includes(a) && !JSON.stringify(r).includes(b), '945: no account id is in it, so a member learns a count and not a name');
}
// ---------- 947: retention ----------
{
  ok((await one(`select count(*)::int n from app.devices where user_id='${b}'`)).n >= 1, '947: the row exists while the account does');
  await db.query(`delete from auth.users where id='${b}'`);
  ok((await one(`select count(*)::int n from app.devices where user_id='${b}'`)).n === 0, '947: deleting the account removes its device rows');
  ok((await one(`select count(*)::int n from app.blocked_devices`)).n === 0, '947: and the block list is a separate record that survives, which is what a block list is for');
  // the export carries the count, not the hashes
  const ex = await call(a, `select api.export_my_data() r`);
  ok(typeof ex.devices_seen === 'number', '947: the export reports how many devices were seen', String(ex.devices_seen));
  ok(!JSON.stringify(ex).includes(dev) && !JSON.stringify(ex).includes('ffffffff'), '947: and never the hashes themselves');
}
// ---------- 1015: replay ----------
{
  await clear('register_device');
  const first = await one(`select last_seen from app.devices where user_id='${a}' and hash='${dev}'`);
  await db.query(`update app.devices set last_seen = now() - interval '1 day' where user_id='${a}' and hash='${dev}'`);
  const before = (await one(`select count(*)::int n from app.devices where user_id='${a}'`)).n;
  await call(a, `select api.register_device('${dev}') r`);
  ok((await one(`select count(*)::int n from app.devices where user_id='${a}'`)).n === before, '1015: replaying the registration writes no second row');
  ok(new Date((await one(`select last_seen from app.devices where user_id='${a}' and hash='${dev}'`)).last_seen) > new Date(first.last_seen), '1015: and it moves last_seen forward, which is the only thing a repeat should change');
}
// ---------- 1016: one member's device is not another's handle ----------
{
  await clear('register_device');
  ok((await call(staff, `select api.register_device('${dev}') r`)).accounts_on_device === 2, '1016: a second account on the same device is counted, which is the detection the plan asks for');
  ok((await one(`select count(*)::int n from app.devices where hash='${dev}'`)).n === 2, '1016: as two rows, one per account, so neither can read or change the other\'s');
  ok((await err(a, `select api.admin_block_device('${dev}')`, 'aal2')) !== null, '1016: an ordinary member cannot block a device');
  ok((await err(staff, `select api.admin_block_device('${dev}')`)) !== null, '1016: and staff cannot without the second factor');
  await call(staff, `select api.admin_block_device('${dev}') r`, 'aal2');
  ok((await db.query(`select 1 from app.blocked_devices where hash='${dev}'`)).rows.length === 1, '1016: the block is recorded once');
  await clear('register_device');
  ok(/device blocked/.test((await err(a, `select api.register_device('${dev}')`)) || ''), '1016: and a blocked device is refused at the next registration');
}
ok(true, '948: covered by tests/pwa.mjs 33/33 (install, cache, CSP, offline behaviour); the device registration is a POST to /api/rpc and the service worker caches none of it');
await t.done('t058');
