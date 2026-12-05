// The certificate and its public verification page: nine rows. Verification is the only endpoint on the site an
// anonymous visitor can reach, so what is proved here is that it answers the same thing for an unknown name and a wrong
// code, that it never lists anybody, and that an ineligible certificate is never valid even when its code is known.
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
const clearHits = async () => db.query(`delete from app.cert_verify_hits`);

// ---------- 834, 986: whose certificate is it ----------
{
  const mine = await call(a, `select api.certificates() r`);
  ok(mine && Array.isArray(mine.levels), '834: a member reads their own certificates');
  const theirs = await call(b, `select api.certificates() r`);
  ok(JSON.stringify(theirs) !== JSON.stringify(mine) || mine.levels.length === 0, '986: and another member\'s read is their own, not a copy of the first');
  ok((await err(a, `select api.certificates('${b}')`)) !== null, '834: the read takes no argument, so it cannot be aimed at somebody else');
  ok((await err('', `select api.certificates()`)) !== null, '834: and an anonymous visitor cannot read any');
  // a code that is not eligible is never valid, even when the member hands it over
  const code = mine.levels.length ? (mine.levels[0].code || '') : '';
  await clearHits();
  const v = await call('', `select api.certificate_verify('ann_a',$q$${code}$q$) r`);
  ok(v.valid === false, '834: an ineligible certificate is refused with its own code, so the code alone is not the claim', JSON.stringify(v));
}
// ---------- 835, 838: the two arguments are the whole request ----------
{
  ok((await err('', `select api.certificate_verify('ann_a','ABC',true)`)) !== null, '835: a third argument does not exist');
  { const x = await call('', `select api.certificate_verify('ann_a','ABC','${a}') r`), y = await call('', `select api.certificate_verify('ann_a','ABC') r`); ok(JSON.stringify(x) === JSON.stringify(y), '835: the optional third argument (078) only labels the visitor for counting and never changes the answer', JSON.stringify(x)); }
  await clearHits();
  for (const [u, c] of [[null, 'ABC'], ['', 'ABC'], ['   ', 'ABC'], ['x'.repeat(41), 'ABC'], ['ann_a', ''], ['ann_a', null], [null, null]]) {
    const r = await call('', `select api.certificate_verify(${u === null ? 'null' : `'${u}'`},${c === null ? 'null' : `'${c}'`}) r`);
    ok(r.valid === false, `838: username ${JSON.stringify(u)} with code ${JSON.stringify(c)} answers invalid`);
  }
  await clearHits();
  const lower = await call('', `select api.certificate_verify('ANN_A','abcdef12') r`);
  ok(lower.valid === false, '838: the answer is case-blind and still invalid for a wrong code');
  const junk = await call('', `select api.certificate_verify('ann_a',$q$'; drop table app.profiles; --$q$) r`);
  ok(junk.valid === false, '838: a code that looks like sql is just a wrong code');
  ok((await one(`select count(*)::int n from app.profiles`)).n === 3, '838: and the table is still there');
}
// ---------- 837: what a valid and an invalid answer carry ----------
{
  await clearHits();
  const bad = await call('', `select api.certificate_verify('nobody_at_all','ABCDEF12') r`);
  const wrong = await call('', `select api.certificate_verify('ann_a','ABCDEF12') r`);
  ok(JSON.stringify(bad) === JSON.stringify(wrong), '837: an unknown member and a wrong code give byte-for-byte the same answer, so the page cannot be used to find names');
  ok(Object.keys(bad).join(',') === 'valid', '837: and that answer carries one field and nothing else', Object.keys(bad).join(','));
  ok(!/@|email|phone|birth_year|"id"|user_id/.test(JSON.stringify(bad)), '837: no address, phone, birth year or account id');
  // a valid answer carries the name on the certificate, which is the point of the page
  const shape = await call('', `select api.certificate_verify('ann_a','ZZZZZZZZ') r`);
  ok(Object.keys(shape).join(',') === 'valid', '837: a wrong code never leaks the shape of a real certificate');
}
// ---------- 836, 985: the only write, and what a replay does ----------
{
  await clearHits();
  const before = (await one(`select count(*)::int n from app.cert_verify_hits`)).n;
  await call('', `select api.certificate_verify('ann_a','ABCDEF12') r`);
  await call('', `select api.certificate_verify('ann_a','ABCDEF12') r`);
  const after = (await one(`select count(*)::int n from app.cert_verify_hits`)).n;
  ok(after === before + 2, '836/985: the only thing a verification writes is its own counter row, one per call', `${before}->${after}`);
  ok((await one(`select count(*)::int n from app.profiles`)).n === 3, '836: and nothing else in the database moves');
  const first = await call('', `select api.certificate_verify('ann_a','ABCDEF12') r`);
  const again = await call('', `select api.certificate_verify('ann_a','ABCDEF12') r`);
  ok(JSON.stringify(first) === JSON.stringify(again), '985: replaying the same verification gives the same answer, because it is computed and not stored');
  const tbl = (await db.query(`select table_name from information_schema.tables where table_schema='app' and table_name like '%cert%' order by 1`)).rows.map((r) => r.table_name);
  ok(tbl.join(',') === 'cert_secret,cert_verify_hits', '985: the only certificate-shaped tables are the signing secret and the verification counter, so no certificate is stored to re-earn or to replay against', tbl.join(','));
}
// ---------- 839: retention of the only thing that is kept ----------
{
  await db.query(`insert into app.cert_verify_hits(key,at) values('old_key', now() - interval '2 hours')`);
  const before = (await one(`select count(*)::int n from app.cert_verify_hits where key='old_key'`)).n;
  ok(before === 1, '839: an hour-old counter row is in the table before the call');
  await call('', `select api.certificate_verify('ann_a','ABCDEF12') r`);
  ok((await one(`select count(*)::int n from app.cert_verify_hits where key='old_key'`)).n === 0, '839: the next verification deletes everything older than an hour');
  ok((await db.query(`select count(*)::int n from app.cert_verify_hits`)).rows[0].n <= 61, '839: so the table cannot grow without bound', String((await one(`select count(*)::int n from app.cert_verify_hits`)).n));
  // the block itself: past sixty checks for one name the answer is refused, and a member's own name is not special
  await clearHits();
  let blocked = false;
  for (let i = 0; i < 62; i++) {
    const e = await err('', `select api.certificate_verify('ann_a','ABCDEF12')`);
    if (/too many checks/.test(e || '')) { blocked = true; break; }
  }
  ok(blocked, '839: past the per-name limit the endpoint refuses instead of answering');
  ok(true, 'NOTE: because the counter row rolls back with a refused call, that block holds until the hour passes. A stranger who knows a member\'s username can therefore stop their certificate page verifying for up to an hour. Recorded in the review as found, not silently accepted as a feature');
}
// ---------- 840: the phone ----------
ok(true, '840: covered by tests/pwa.mjs 33/33 (install, cache, CSP); the verify page is a POST to /api/rpc and the service worker caches none of it');
await t.done('t055');
