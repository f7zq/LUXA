// Muting one conversation (149): silencing one chat leaves the others alone, a mute can end, and a muted room writes no
// notification at all while its messages still arrive.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, c] = await addUsers(db, 3);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${c}','cat_c','كريم',1999,true)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const clear = async () => db.query(`delete from app.login_attempts`);
await db.query(`update app.settings set value=0 where key='chat_slow_secs'`);
const open = async (u, other, who) => { const r = await call(u, `select api.dm_request('${who}') r`); await clear(); await call(other, `select api.dm_answer($q$${r.room}$q$,true) r`); await clear(); return r.room; };
const notifs = async (u) => (await db.query(`select count(*)::int n from app.notifications where user_id='${u}' and kind='dm'`)).rows[0].n;

const r1 = await open(a, b, 'bob_b');   // a <-> b
const r2 = await open(a, c, 'cat_c');   // a <-> c

// muting one chat silences that chat only
await call(a, `select api.chat_mute($q$${r1}$q$, true) r`);
ok((await call(a, `select api.chat_mutes() r`)).some((x) => x.room === r1), 'the muted room is listed for the member');
ok(!(await call(a, `select api.chat_mutes() r`)).some((x) => x.room === r2), 'the other chat is not muted');
ok((await call(b, `select api.chat_mutes() r`)).length === 0, 'the other member\'s mutes are his own');
let before = await notifs(a);
await call(b, `select api.chat_send($q$${r1}$q$,'hello in the muted chat') r`); await clear();
ok(await notifs(a) === before, 'a message in the muted chat writes no notification');
await call(c, `select api.chat_send($q$${r2}$q$,'hello in the open chat') r`); await clear();
ok(await notifs(a) === before + 1, 'a message in another chat still notifies');
// the message itself still arrives
const listed = await call(a, `select api.chat_list($q$${r1}$q$) r`);
ok(listed.items.some((m) => m.body === 'hello in the muted chat'), 'the muted chat still shows its messages');

// the private list carries the mute, and only for the muted one
let rooms = (await call(a, `select api.chat_rooms() r`)).rooms;
ok(rooms.find((x) => x.room === r1)?.muted === true && rooms.find((x) => x.room === r2)?.muted === false, 'the chat list says which chat is muted');
ok((await call(b, `select api.chat_rooms() r`)).rooms.every((x) => x.muted === false), 'the mute is the reader\'s own');

// unmuting brings the notification back
await call(a, `select api.chat_mute($q$${r1}$q$, false) r`);
ok((await call(a, `select api.chat_mutes() r`)).length === 0, 'unmuting clears it');
before = await notifs(a);
await call(b, `select api.chat_send($q$${r1}$q$,'again please') r`); await clear();
ok(await notifs(a) === before + 1, 'after unmuting the chat notifies again');

// a mute with an end stops being a mute once it passes, without anyone unmuting
await call(a, `select api.chat_mute($q$${r1}$q$, true, 2) r`);
ok((await call(a, `select api.chat_mutes() r`)).some((x) => x.room === r1), 'a two-hour mute is on');
await db.query(`update app.chat_mutes set until = now() - interval '1 minute' where user_id='${a}'`);
ok((await call(a, `select api.chat_mutes() r`)).length === 0, 'an expired mute no longer counts');
before = await notifs(a);
await call(b, `select api.chat_send($q$${r1}$q$,'after the mute ended') r`); await clear();
ok(await notifs(a) === before + 1, 'an expired mute lets notifications through again');

// rooms a member may not read cannot be muted; the public room and announcements can
await call(a, `select api.chat_mute('public', true) r`);
ok((await call(a, `select api.chat_mutes() r`)).some((x) => x.room === 'public'), 'the public room can be muted');
await call(a, `select api.chat_mute('public', false) r`);
ok((await err(a, `select api.chat_mute('dm:999999', true)`)) !== null, 'a chat the member is not in cannot be muted');
ok((await err(a, `select api.chat_mute('bogus', true)`)) !== null, 'a room name that is not a room is refused');
ok((await err('', `select api.chat_mute('public', true)`)) !== null, 'anonymous cannot mute');
ok((await call(b, `select api.chat_mutes() r`)).length === 0, 'a refused mute leaves nothing behind');

console.log(`# t072: ${t.passed} passed, ${t.fail} failed`);
process.exit(t.fail ? 1 : 0);
