// Slice 2 (migration 004): api.mistakes_list returns the student's own mistakes, newest first, capped, with word/ar from content. Anon denied.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '004_mistakes_list', '005_freeze_paidonly']); ok(true, 'migrations run twice (idempotent)');
const [u1, u2] = await addUsers(db, 2);
const as = asUser(db);

const word = (id, ar) => ({ item_id: id, ctype: 'vocabulary', level: 'Foundation', ord: 1, payload: { word: id, ar, id, level: 'Foundation', pos: 'noun', theme: 'food' } });
for (const c of [word('fa', 'تفاحة'), word('fb', 'كتاب')]) await db.query(`insert into app.learn_content(item_id,ctype,level,ord,payload) values('${c.item_id}','${c.ctype}','${c.level}',1,'${JSON.stringify(c.payload)}')`);

// u1: 3 mistakes (2 on fa, 1 on fb); u2: 1 mistake that must never leak
await db.query(`insert into app.mistakes(user_id,item_id,kind,qtype,given,created_at) values
  ('${u1}','fa','practice','mc','wrong1', now() - interval '3 hours'),
  ('${u1}','fb','test','typed','wrong2', now() - interval '2 hours'),
  ('${u1}','fa','test','mc','wrong3', now() - interval '1 hour'),
  ('${u2}','fa','practice','mc','other', now())`);

const r = (await as(u1, 'aal1', () => db.query(`select api.mistakes_list() r`))).rows[0].r;
ok(r.length === 3, 'mistakes_list returns only my mistakes');
ok(r[0].given === 'wrong3' && r[2].given === 'wrong1', 'newest first');
ok(r[0].word === 'fa' && r[0].ar === 'تفاحة', 'word and Arabic meaning join from content');
ok(r.every((m) => m.kind && m.qtype && m.at), 'kind, qtype and timestamp are present');
ok(!r.some((m) => m.given === 'other'), "another student's mistakes never leak");

// cap at 200
await db.query(`insert into app.mistakes(user_id,item_id,kind,given) select '${u1}','fa','test','bulk' || g from generate_series(1, 210) g`);
const r2 = (await as(u1, 'aal1', () => db.query(`select api.mistakes_list() r`))).rows[0].r;
ok(r2.length === 200, 'the list is capped at 200 rows');

// empty student gets an empty list, not an error
const r3 = (await as((await addUsers(db, 1))[0], 'aal1', () => db.query(`select api.mistakes_list() r`))).rows[0].r;
ok(Array.isArray(r3) && r3.length === 0, 'a student with no mistakes gets an empty list');

// anonymous callers are refused (no execute on api for anon)
ok((await as('', '', () => thr(() => db.query(`select api.mistakes_list() r`)))).length > 0, 'anonymous callers are refused');

t.done('t006');
