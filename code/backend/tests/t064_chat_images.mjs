// Chat images for the team only (137): a member cannot send one, a staff member can (at aal2, into his own folder, in a
// room he may write in), every reader of the room can ask for it, outsiders and blocked authors cannot.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, c, mod] = await addUsers(db, 4);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${c}','cat_c','كريم',1997,true),('${mod}','mod_m','مشرف',1990,true)`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${mod}','moderator',false)`);
await db.query(`update app.settings set value=0 where key='chat_slow_secs'`);
const as = asUser(db);
const call = (u, sql, aal = 'aal2') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal2') => as(u, aal, () => thr(() => db.query(sql)));
const clear = async () => db.query(`delete from app.login_attempts`);
const path = (u, n = '11111111-2222-3333-4444-555555555555') => `${u}/${n}.jpg`;

ok((await err(a, `select api.chat_image_send('public',$q$${path(a)}$q$)`)) !== null, 'a member cannot send an image');
ok((await err('', `select api.chat_image_send('public',$q$${path(mod)}$q$)`)) !== null, 'anonymous cannot send an image');
ok((await err(mod, `select api.chat_image_send('public',$q$${path(mod)}$q$)`, 'aal1')) !== null, 'staff at aal1 is refused');
ok((await err(mod, `select api.chat_image_send('public',$q$${path(a)}$q$)`)) !== null, 'a path in someone else\'s folder is refused');
ok((await err(mod, `select api.chat_image_send('public',$q$${mod}/../x.jpg$q$)`)) !== null, 'a path that is not a random id is refused');
ok((await err(mod, `select api.chat_image_send('public',$q$${path(mod).replace('.jpg', '.gif')}$q$)`)) !== null, 'only jpg, png and webp');
ok((await err(mod, `select api.chat_image_send('public',$q$${path(mod)}$q$,repeat('x',201))`)) !== null, 'a caption over 200 characters is refused');
const r = await call(mod, `select api.chat_image_send('public',$q$${path(mod)}$q$,'  Week one  ') r`);
ok(r.id > 0, 'staff sends an image into the public room');
const list = await call(b, `select api.chat_list('public') r`, 'aal1');
const row = list.items.find((i) => i.id === r.id);
ok(row.image === true && row.body === 'Week one', 'readers see that it is an image, with the caption, and no path');
ok(!JSON.stringify(row).includes(mod), 'the storage path is never in the list');
ok((await call(b, `select api.chat_image_open(${r.id}) r`, 'aal1')) === path(mod), 'a reader of the room gets the path from the check');
ok((await err('', `select api.chat_image_open(${r.id})`)) !== null, 'anonymous cannot open it');
const plain = await call(a, `select api.chat_send('public','hi') r`, 'aal1');
ok((await err(b, `select api.chat_image_open(${plain.id})`, 'aal1')) !== null, 'a text message has no image to open');
await db.query(`insert into app.chat_blocks(blocker,blocked) values('${b}','${mod}')`);
ok((await err(b, `select api.chat_image_open(${r.id})`, 'aal1')) !== null, 'a reader who blocked the author cannot open it');
// private room: only its two members
await clear();
const req = await call(a, `select api.dm_request('mod_m') r`, 'aal1'); await clear();
await call(mod, `select api.dm_answer($q$${req.room}$q$,true) r`); await clear();
const d = await call(mod, `select api.chat_image_send($q$${req.room}$q$,$q$${path(mod, '99999999-2222-3333-4444-555555555555')}$q$) r`);
ok(d.id > 0, 'staff can send into a private chat he is in');
ok((await call(a, `select api.chat_image_open(${d.id}) r`, 'aal1')) !== null, 'the other member can open it');
ok((await err(c, `select api.chat_image_open(${d.id})`, 'aal1')) !== null, 'an outsider cannot open a private image');
ok((await err(mod, `select api.chat_image_send('dm:999999',$q$${path(mod, 'aaaaaaaa-2222-3333-4444-555555555555')}$q$)`)) !== null, 'a room he is not in is refused');
console.log('# t064 done');
