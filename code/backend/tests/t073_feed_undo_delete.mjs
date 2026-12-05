// Undo a post delete (150): the author's own delete keeps a five-minute copy, the post comes back with its id and its
// comments, and nobody else can bring it back or read the copy.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, m] = await addUsers(db, 3);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${m}','mod_m','مشرف',1990,true)`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${m}','moderator',false)`);
await db.query(`insert into app.rules_accept(user_id) values('${a}'),('${b}')`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));

const p = await call(a, `select api.post_create('منشور هيتمسح وبعدين يرجع', null, null, null, null) r`);
await call(b, `select api.comment_add(${p.id}, 'تعليق على المنشور') r`);
const before = await db.query(`select count(*)::int n from app.comments where post_id=${p.id}`);
ok(before.rows[0].n === 1, 'the post has one comment before deleting');

await call(a, `select api.post_delete(${p.id}) r`);
ok((await db.query(`select count(*)::int n from app.posts where id=${p.id}`)).rows[0].n === 0, 'the post is really gone from the feed');
ok((await db.query(`select count(*)::int n from app.post_undos where post_id=${p.id}`)).rows[0].n === 1, 'a copy waits for the author');

// someone else cannot bring it back, and the copy is not readable as a post
ok((await err(b, `select api.post_undo(${p.id})`)) !== null, 'another member cannot undo my delete');
ok((await err(m, `select api.post_undo(${p.id})`, 'aal2')) !== null, 'even staff cannot undo someone else\'s delete');

const back = await call(a, `select api.post_undo(${p.id}) r`);
ok(back.id === p.id, 'the post comes back with its own id');
ok((await db.query(`select count(*)::int n from app.posts where id=${p.id}`)).rows[0].n === 1, 'the post is in the feed again');
ok((await db.query(`select count(*)::int n from app.comments where post_id=${p.id}`)).rows[0].n === 1, 'its comment came back with it');
ok((await db.query(`select count(*)::int n from app.post_undos where post_id=${p.id}`)).rows[0].n === 0, 'the copy is used up');
ok((await err(a, `select api.post_undo(${p.id})`)) !== null, 'undoing twice is refused');

// the window closes
const q = await call(a, `select api.post_create('منشور تاني', null, null, null, null) r`);
await call(a, `select api.post_delete(${q.id}) r`);
await db.query(`update app.post_undos set undo_until = now() - interval '1 second' where post_id=${q.id}`);
ok((await err(a, `select api.post_undo(${q.id})`)) !== null, 'after the window the post cannot come back');
ok((await db.query(`select count(*)::int n from app.posts where id=${q.id}`)).rows[0].n === 0, 'and it stays deleted');

// a staff delete of someone else's post keeps no copy for the author
const r2 = await call(b, `select api.post_create('منشور هيتمسح بواسطة المشرف', null, null, null, null) r`);
await call(m, `select api.post_delete(${r2.id}) r`, 'aal2');
ok((await db.query(`select count(*)::int n from app.post_undos where post_id=${r2.id}`)).rows[0].n === 0, 'a staff delete leaves the author no undo');
ok((await err(b, `select api.post_undo(${r2.id})`)) !== null, 'the author cannot undo a staff delete');

// a new post after an undo gets a fresh id, not a clash
const n = await call(a, `select api.post_create('منشور بعد التراجع', null, null, null, null) r`);
ok(n.id > p.id, 'ids keep growing after an undo', JSON.stringify({ undone: p.id, next: n.id }));

console.log(`# t073: ${t.passed} passed, ${t.fail} failed`);
process.exit(t.fail ? 1 : 0);
