// Chat pins and the first unread message (136): a private chat can be pinned to the top, five at most, only by a
// member of that chat; opening a chat says where the first unread message is, once.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, c, d1, d2, d3, d4, d5] = await addUsers(db, 8);
const names = [[a, 'ann_a'], [b, 'bob_b'], [c, 'cat_c'], [d1, 'u_d1'], [d2, 'u_d2'], [d3, 'u_d3'], [d4, 'u_d4'], [d5, 'u_d5']];
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values ${names.map(([i, n]) => `('${i}','${n}','${n}',1998,true)`).join(',')}`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const clear = async () => db.query(`delete from app.login_attempts`);
await db.query(`update app.settings set value=0 where key='chat_slow_secs'`);
const open = async (u, other, who) => { const r = await call(u, `select api.dm_request('${who}') r`); await clear(); await call(other, `select api.dm_answer($q$${r.room}$q$,true) r`); await clear(); return r.room; };

const r1 = await open(a, b, 'bob_b');
const r2 = await open(a, c, 'cat_c');
let rooms = (await call(a, `select api.chat_rooms() r`)).rooms;
ok(rooms[0].room === r2 && rooms.every((x) => x.pinned === false), 'before pins, newest chat first and nothing pinned');
await call(a, `select api.chat_room_pin($q$${r1}$q$,true) r`); await clear();
rooms = (await call(a, `select api.chat_rooms() r`)).rooms;
ok(rooms[0].room === r1 && rooms[0].pinned === true && rooms[1].pinned === false, 'a pinned chat moves to the top and says so');
ok((await call(b, `select api.chat_rooms() r`)).rooms.every((x) => x.pinned === false), 'the pin is the pinner\'s own: the other member sees none');
await call(a, `select api.chat_room_pin($q$${r1}$q$,false) r`); await clear();
rooms = (await call(a, `select api.chat_rooms() r`)).rooms;
ok(rooms[0].room === r2, 'unpin puts it back in order');
ok((await err(c, `select api.chat_room_pin($q$${r1}$q$,true)`)) !== null, 'a member who is not in the chat cannot pin it');
ok((await err(a, `select api.chat_room_pin('public',true)`)) !== null, 'only private chats can be pinned');
ok((await err(a, `select api.chat_room_pin($q$dm:abc$q$,true)`)) !== null, 'a malformed room is refused');
ok((await err('', `select api.chat_room_pin($q$${r1}$q$,true)`)) !== null, 'anonymous cannot pin');
// limit of five
const extra = [];
for (const [u, n] of [[d1, 'u_d1'], [d2, 'u_d2'], [d3, 'u_d3'], [d4, 'u_d4'], [d5, 'u_d5']]) extra.push(await open(a, u, n));
for (const r of extra.slice(0, 5)) { await call(a, `select api.chat_room_pin($q$${r}$q$,true) r`); await clear(); }
ok((await err(a, `select api.chat_room_pin($q$${r1}$q$,true)`)) !== null, 'a sixth pin is refused');
await clear();

// first unread
const m1 = await call(b, `select api.chat_send($q$${r1}$q$,'one') r`); await clear();
const m2 = await call(b, `select api.chat_send($q$${r1}$q$,'two') r`); await clear();
const first = await call(a, `select api.chat_list($q$${r1}$q$) r`);
ok(first.first_unread === m1.id, 'opening a chat names the first unread message');
const again = await call(a, `select api.chat_list($q$${r1}$q$) r`);
ok(again.first_unread === null, 'opening it again, nothing is unread');
await call(a, `select api.chat_send($q$${r1}$q$,'mine') r`); await clear();
ok((await call(a, `select api.chat_list($q$${r1}$q$) r`)).first_unread === null, 'my own messages never count as unread');
ok(m2.id > m1.id, 'ids grow');

// 147: every listed message carries the writer's level for the badge in the public room.
const pub = await call(a, `select api.chat_send('public','hi all') r`); await clear();
const listed = await call(b, `select api.chat_list('public') r`);
const row = listed.items.find((x) => x.id === pub.id);
ok(!!row && typeof row.author.level === 'string' && row.author.level.length > 0, 'a public message carries the writer level (147)', JSON.stringify(row?.author));
ok(!!row && row.author.username === 'ann_a' && 'name' in row.author, 'the rest of the author object is untouched', JSON.stringify(row?.author));
console.log(`# t063: ${t.passed ?? ''}`);
