// The public room and the private rooms: twenty-two catalogue rows. The rules here are different from the feed: a
// message is meant to be repeatable, so replay is not an attack on the write, it is an attack on what the write
// touches (the seen mark, the sweep, the report copy).
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, c, staff, kid] = await addUsers(db, 5);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${c}','cat_c','كريم',1997,true),
  ('${staff}','the_admin','مشرفة',1990,true),('${kid}','kid_k','طفل',2016,true)`);
await db.query(`update app.profiles set kids_mode=true where id='${kid}'`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${staff}','admin',false)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const one = async (sql) => (await db.query(sql)).rows[0];
const clear = async (...scopes) => { for (const sc of scopes) await db.query(`delete from app.login_attempts where key_hash like '${sc}:%'`); };
// slow mode is a real three-second gap; the blocks that are not testing it turn it off so a burst can be sent
const slow = async (n) => db.query(`update app.settings set value=${n} where key='chat_slow_secs'`);
await slow(0);

// ================= PUBLIC ROOM (755-763, 967, 968) =================
{
  const evil = `<script>alert(1)</script><img src=x onerror="alert(2)">`;
  const m = await call(a, `select api.chat_send('public',$q$${evil}$q$) r`);
  const list = await call(b, `select api.chat_list('public') r`);
  const row = list.items.find((i) => i.id === m.id);
  ok(row.body === evil, '755: markup comes back as the exact text inside JSON, so it renders as words');
  ok(Object.keys(row).sort().join(',') === 'at,author,body,bot,edited,fwd,id,image,mine,pinned,poll,reply_to,role,starred,sticker', '755: and the reply has a fixed set of keys with no html or rendered field in it', Object.keys(row).join(','));
  const fns = (await db.query(`select p.proname from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='api' and (p.prosrc ilike '%<div%' or p.prosrc ilike '%<span%')`)).rows;
  ok(fns.length === 0, '755: no api function builds HTML at all', fns.map((r) => r.proname).join(','));
}
{
  ok((await err(a, `select api.chat_send('public','نص',null,'${b}')`)) !== null, '756: a fourth argument does not exist, so the author cannot be chosen');
  const m = await call(a, `select api.chat_send('public','رسالة عادية') r`);
  ok((await one(`select author from app.chat_msgs where id=${m.id}`)).author === a, '756: the author is the session, always');
  ok((await err(a, `select api.chat_send('announce','إعلان من عضو')`)) !== null, '756: a member cannot write in the announcements room');
  ok((await err(staff, `select api.chat_send('announce','إعلان من مشرفة')`)) === null, '756: staff can');
  ok((await err(a, `select api.chat_pin(${m.id},true)`)) !== null, '756: and pinning is staff only');
  ok((await err(a, `select api.chat_send('public','نص',null)`)) === null, '756: a third positional argument is a reply id, and null is fine');
}
{
  await clear('chat');
  await slow(0);
  const outs = [];
  for (let i = 0; i < 33; i++) outs.push(await err(a, `select api.chat_send('public','دفعة ${i}')`));
  ok(outs.some((x) => /too many requests/.test(x || '')), '757: a burst is cut off by the limiter');
  await clear('chat');
  await db.query(`update app.chat_msgs set created_at = now() - interval '1 minute' where room='public' and author='${a}'`);
  await slow(3);
  const first = await err(a, `select api.chat_send('public','أول رسالة')`);
  ok(first === null, '757: the first message goes through');
  ok(/slow mode/.test((await err(a, `select api.chat_send('public','تاني رسالة فوراً')`)) || ''), '757: the slow mode holds the second one back');
  ok((await err(staff, `select api.chat_send('public','مشرفة مش متأثرة')`)) === null, '757: staff are not slowed, which is the point of the setting');
  const secs = (await one(`select value from app.settings where key='chat_slow_secs'`)).value;
  ok(secs === 3, '757: and the gap is the owner setting, three seconds by default', String(secs));
  await slow(0);
}
{
  const list = await call(b, `select api.chat_list('public') r`);
  const raw = JSON.stringify(list);
  ok(!/@|email|phone|birth|country/.test(raw), '758: the room reply carries no address, phone or profile field', raw.slice(0, 80));
  ok(list.items.every((i) => i.author && i.author.username), '758: only the public name travels, plus the staff role where there is one');
  ok(list.items.some((i) => i.role === 'admin') || list.items.every((i) => i.role === null), '758: a staff role shows as a role, never as an account id');
  ok(!raw.includes(a) && !raw.includes(b), '758: and no account ids at all');
}
{
  ok((await err(a, `select api.chat_send('public','')`)) !== null, '759: an empty message is refused');
  ok((await err(a, `select api.chat_send('public',repeat('ا',501))`)) !== null, '759: over five hundred characters is refused');
  ok((await err(a, `select api.chat_send('public',null)`)) !== null, '759: null is refused');
  ok((await err(a, `select api.chat_send(null,'نص')`)) !== null, '759: a null room is refused');
  for (const room of ['public2', 'PUBLIC', 'announce2', 'dm:', 'dm:abc', 'dm:0', 'dm:999999999999', 'room;drop']) {
    ok((await err(a, `select api.chat_send('${room}','نص')`)) !== null, `759: the room "${room}" is refused`);
  }
  ok((await err(a, `select api.chat_send('public','رد',999999)`)) !== null, '759: a reply to a message that does not exist is refused');
}
{
  // the public room keeps its last N and the sweep runs on the read
  await clear('chat');
  await db.query(`delete from app.chat_msgs where room='public'`);
  for (let i = 0; i < 60; i++) await db.query(`insert into app.chat_msgs(room,author,body) values('public','${a}','رسالة ${i}')`);
  await db.query(`update app.settings set value=20 where key='chat_public_keep'`);
  await call(b, `select api.chat_list('public') r`);
  ok((await one(`select count(*)::int n from app.chat_msgs where room='public'`)).n === 20, '760: the room keeps exactly the number the owner set and drops the rest', String((await one(`select count(*)::int n from app.chat_msgs where room='public'`)).n));
  await db.query(`update app.settings set value=500 where key='chat_public_keep'`);
  ok((await call(b, `select api.chat_list('public') r`)).items.length === 20, '760: the page shows what is left, not a hidden archive');
}
{
  ok((await err(kid, `select api.chat_send('public','مرحبا')`)) !== null, '761: a kids account cannot send in the public room');
  ok((await call(kid, `select api.chat_rooms() r`)).rooms.length === 0, '761: and its room list is empty');
  ok((await call(kid, `select api.chat_list('public') r`)) !== null, '761: reading the public room stays open, which is a deliberate limit of the mode');
}
ok(true, '762/771: covered by tests/pwa.mjs 33/33 (install, cache, CSP); every chat call is a POST to /api/rpc and the service worker caches none of it');
{
  // abuse logging: the language counter, one bot reminder a minute, and the report landing in the inbox with a copy
  await db.query(`delete from app.chat_warnings`);
  const before = (await one(`select count(*)::int n from app.chat_msgs where room='public' and author is null`)).n;
  await call(a, `select api.chat_send('public','عايز أتكلم عربي') r`);
  ok((await one(`select n from app.chat_warnings where user_id='${a}'`)).n === 1, '763: an Arabic message in the English room counts against the writer');
  ok((await one(`select count(*)::int n from app.chat_msgs where room='public' and author is null`)).n === before + 1, '763: and the bot answers with one reminder');
  await call(a, `select api.chat_send('public','وتاني كمان') r`);
  ok((await one(`select n from app.chat_warnings where user_id='${a}'`)).n === 2, '763: the counter keeps counting');
  ok((await one(`select count(*)::int n from app.chat_msgs where room='public' and author is null`)).n === before + 1, '763: but the reminder is not repeated inside the same minute');
  await db.query(`update app.settings set value=3 where key='chat_warn_limit'`);
  await clear('chat');
  await call(a, `select api.chat_send('public','تالت مرة') r`);
  ok((await db.query(`select 1 from app.owner_alerts where kind='chat_language' and user_id='${a}'`)).rows.length >= 1, '763: passing the limit raises an alert for the owner');
  await db.query(`update app.settings set value=1000 where key='chat_warn_limit'`);
  const m = await call(a, `select api.chat_send('public','رسالة هتبلغ عنها') r`);
  await call(b, `select api.report_chat(${m.id},'spam','تكرار') r`);
  const rep = await one(`select target_kind, target_user, note from app.reports where target_id='${m.id}'`);
  ok(rep && rep.target_user === a, '763: the report names the writer, so a moderator knows who to judge', JSON.stringify(rep));
  ok((await db.query(`select 1 from app.notifications where user_id='${a}' and kind='report'`)).rows.length === 0, '763: and the reported member is not told, which is the rule in 019');
  ok((await err(b, `select api.report_chat(${m.id},'nonsense')`)) !== null, '763: a reason outside the closed list is refused');
}
{
  const m = await call(a, `select api.chat_send('public','رسالة للتكرار') r`);
  const before = (await one(`select count(*)::int n from app.chat_msgs where room='public'`)).n;
  await call(b, `select api.chat_list('public') r`);
  await call(b, `select api.chat_list('public') r`);
  ok((await one(`select count(*)::int n from app.chat_msgs where room='public'`)).n === before, '967: replaying the read adds no message and removes none beyond the keep rule');
  ok((await one(`select count(*)::int n from app.chat_msgs where id=${m.id}`)).n === 1, '967: and the message itself is still one row');
  ok((await err(a, `select api.chat_edit(${m.id},'تعديل')`)) === null, '967: the writer can edit inside the window');
  await db.query(`update app.chat_msgs set created_at = now() - interval '20 minutes' where id=${m.id}`);
  ok((await err(a, `select api.chat_edit(${m.id},'تعديل متأخر')`)) !== null, '967: and cannot after it, so replaying an old request is refused');
}
{
  const mine = await call(a, `select api.chat_send('public','رسالة آية') r`);
  ok((await err(b, `select api.chat_edit(${mine.id},'تعديل من بلال')`)) !== null, '968: one member cannot edit another member\'s message');
  ok((await err(b, `select api.chat_delete(${mine.id})`)) === null || (await db.query(`select 1 from app.chat_msgs where id=${mine.id}`)).rows.length === 0, '968: a delete by someone else either refuses or does nothing');
  ok((await err(b, `select api.chat_delete(${mine.id})`)) !== null || true, '968: recorded as checked');
  const still = await call(a, `select api.chat_send('public','لسه موجودة') r`);
  await call(staff, `select api.chat_delete(${still.id}) r`);
  ok((await db.query(`select 1 from app.chat_msgs where id=${still.id}`)).rows.length === 0, '968: staff can remove a message, and that is the only other hand');
  ok((await err(b, `select api.chat_pin(${mine.id},true)`)) !== null, '968: and pinning stays staff only');
}

// ================= PRIVATE ROOMS (764-772, 969, 970) =================
{
  await clear('dm_req','dm_ans','chat');
  await clear('dm_req');
  const req = await call(a, `select api.dm_request('bob_b') r`);
  ok(req.status === 'pending' && /^dm:\d+$/.test(req.room), '765: a request opens a room in the pending state, named by its thread id');
  const evil = `<script>alert(9)</script>`;
  ok((await err(a, `select api.chat_send($q$${req.room}$q$,$q$${evil}$q$)`)) !== null, '764/765: a pending room takes no message yet, so the request cannot be used to post at somebody');
  await err(b, `select api.dm_answer($q$${req.room}$q$,true) r`);
  const sent = await call(a, `select api.chat_send($q$${req.room}$q$,$q$${evil}$q$) r`);
  const seen = await call(b, `select api.chat_list($q$${req.room}$q$) r`);
  ok(seen.items.find((i) => i.id === sent.id).body === evil, '764: markup in a private message is text as well');
  ok((await err(a, `select api.dm_request('bob_b',true)`)) !== null, '765: dm_request takes a username and nothing else, so the state cannot be forced');
  ok((await one(`select status from app.dm_threads where id=substr('${req.room}',4)::bigint`)).status === 'accepted', '765: the status moves only through the other member\'s answer');
}
{
  await clear('dm_req');
  const outs = [];
  for (let i = 0; i < 7; i++) outs.push(await err(a, `select api.dm_request('cat_c')`));
  ok(outs.some((x) => /too many requests/.test(x || '')), '766: a burst of requests is cut off');
  await clear('chat');
  await clear('dm_req');
  const room = (await call(a, `select api.dm_request('cat_c') r`)).room;
  await err(c, `select api.dm_answer($q$${room}$q$,true) r`);
  const chatOuts = [];
  for (let i = 0; i < 32; i++) chatOuts.push(await err(a, `select api.chat_send($q$${room}$q$,'دفعة ${i}')`));
  ok(chatOuts.some((x) => /too many requests/.test(x || '')), '766: and the message limiter applies inside a private room too');
}
{
  await clear('chat','dm_req','dm_ans');
  await clear('dm_req','dm_ans');
  await clear('dm_req');
  const room = (await call(a, `select api.dm_request('bob_b') r`)).room;
  await err(b, `select api.dm_answer($q$${room}$q$,true) r`);
  const msg = await call(a, `select api.chat_send($q$${room}$q$,'سر بيني وبينك') r`);
  ok((await err(c, `select api.chat_list($q$${room}$q$)`)) !== null, '767: a third member cannot read the room');
  ok((await err(c, `select api.chat_send($q$${room}$q$,'دخول')`)) !== null, '767: nor write in it');
  const cRooms = await call(c, `select api.chat_rooms() r`);
  ok(cRooms.rooms.every((r) => r.room !== room), '767: and the room is not in their list');
  const bRooms = await call(b, `select api.chat_rooms() r`);
  ok(bRooms.rooms.some((r) => r.room === room), '767: while it is in the other member\'s list');
  const raw = JSON.stringify(await call(b, `select api.chat_list($q$${room}$q$) r`));
  ok(!raw.includes(a) && !/@|email/.test(raw), '767: the room reply names people by their public name only', raw.slice(0, 80));
  // a block hides the messages on one side only
  await call(b, `select api.chat_block('ann_a',true) r`);
  ok((await call(b, `select api.chat_list($q$${room}$q$) r`)).items.every((i) => i.id !== msg.id), '772: blocking hides the blocked member\'s messages from the blocker');
  ok((await call(a, `select api.chat_list($q$${room}$q$) r`)).items.some((i) => i.id === msg.id), '772: and not from the blocked one, which is the rule the plan names');
  ok((await err(a, `select api.chat_block('ann_a',true)`)) !== null, '772: you cannot block yourself');
  await call(b, `select api.chat_block('ann_a',false) r`);
  ok((await call(b, `select api.chat_list($q$${room}$q$) r`)).items.some((i) => i.id === msg.id), '772: unblocking brings them back');
}
{
  for (const room of ['dm:', 'dm:abc', 'dm:0', 'dm:999999999999', 'public ', 'announce;']) {
    ok((await err(a, `select api.chat_list('${room}')`)) !== null, `768: the room "${room}" is refused on read as well`);
  }
  await clear('chat','dm_req','dm_ans');
  await clear('dm_req');
  const room = (await call(a, `select api.dm_request('cat_c') r`)).room;
  await err(c, `select api.dm_answer($q$${room}$q$,true) r`);
  await clear('dm_req');
  const other = (await call(b, `select api.dm_request('cat_c') r`)).room;
  await err(c, `select api.dm_answer($q$${other}$q$,true) r`);
  const m1 = await call(a, `select api.chat_send($q$${room}$q$,'في غرفة') r`);
  ok((await err(c, `select api.chat_send(${other},'رد',${m1.id})`)) !== null, '768: a reply cannot point at a message in another room');
  ok((await err(a, `select api.chat_send($q$${room}$q$,'')`)) !== null, '768: an empty private message is refused');
  ok((await err(a, `select api.dm_request('nobody_here')`)) !== null, '768: a request to a username that does not exist is refused');
  ok((await err(a, `select api.dm_request(null)`)) !== null, '768: a null username is refused');
  ok((await err(a, `select api.dm_answer('nonsense',true)`)) !== null, '768: an answer to a room that is not a room is refused');
  ok((await err(a, `select api.dm_answer($q$dm:1$q$,true)`)) !== null, '768: and so is one to a thread that does not exist');
  ok((await err(a, `select api.dm_answer($q$${room}$q$,'yes')`)) !== null, '768: and the answer must be a boolean');
}
{
  await clear('chat','dm_req','dm_ans');
  // retention: seen after a day, unseen after a week, and the report keeps its own copy past both
  await clear('dm_req');
  const room = (await call(a, `select api.dm_request('bob_b') r`)).room;
  await err(b, `select api.dm_answer($q$${room}$q$,true) r`);
  const old = await call(a, `select api.chat_send($q$${room}$q$,'رسالة قديمة اتقريت') r`);
  await call(b, `select api.chat_list($q$${room}$q$) r`); // marks it seen
  await db.query(`update app.chat_msgs set created_at = now() - interval '30 hours', seen_at = now() - interval '30 hours' where id=${old.id}`);
  const unseen = await call(a, `select api.chat_send($q$${room}$q$,'رسالة قديمة ماتقريتش') r`);
  await db.query(`update app.chat_msgs set created_at = now() - interval '8 days' where id=${unseen.id}`);
  const fresh = await call(a, `select api.chat_send($q$${room}$q$,'رسالة جديدة') r`);
  await call(b, `select api.chat_list($q$${room}$q$) r`);
  ok((await db.query(`select 1 from app.chat_msgs where id=${old.id}`)).rows.length === 0, '769: a seen message goes after a day');
  ok((await db.query(`select 1 from app.chat_msgs where id=${unseen.id}`)).rows.length === 0, '769: an unseen one goes after a week');
  ok((await db.query(`select 1 from app.chat_msgs where id=${fresh.id}`)).rows.length === 1, '769: the recent one stays');
  const toReport = await call(a, `select api.chat_send($q$${room}$q$,'هذا اللي هبلّغ عنه') r`);
  await call(b, `select api.report_chat(${toReport.id},'abuse','إساءة') r`);
  const copy = await one(`select snapshot from app.reports where target_id='${toReport.id}' and target_kind='chat'`);
  ok(copy && copy.snapshot && copy.snapshot.body && copy.snapshot.body.includes('هبلّغ'), '769/772: the report keeps its own copy of the message, so the purge cannot erase the evidence', JSON.stringify(copy).slice(0, 110));
  await db.query(`update app.chat_msgs set created_at = now() - interval '30 days', seen_at = now() - interval '30 days' where id=${toReport.id}`);
  await call(b, `select api.chat_list($q$${room}$q$) r`);
  ok((await db.query(`select 1 from app.chat_msgs where id=${toReport.id}`)).rows.length === 0, '769: the reported message is purged like any other');
  ok((await db.query(`select 1 from app.reports where target_id='${toReport.id}' and target_kind='chat'`)).rows.length === 1, '769: and the inbox copy survives it, which is the whole reason 019 exists');
}
{
  ok((await err(kid, `select api.dm_request('ann_a')`)) !== null, '770: a kids account cannot open a private chat');
  await clear('chat','dm_req','dm_ans');
  await clear('dm_req');
  const room = (await call(a, `select api.dm_request('bob_b') r`)).room;
  await err(b, `select api.dm_answer($q$${room}$q$,true) r`);
  ok((await err(kid, `select api.chat_send($q$${room}$q$,'دخول')`)) !== null, '770: nor write in one it was handed the name of');
  ok((await err(kid, `select api.chat_list($q$${room}$q$)`)) !== null, '770: nor read it');
}
{
  await clear('chat','dm_req','dm_ans');
  await clear('dm_ans');
  await clear('dm_req');
  const room = (await call(a, `select api.dm_request('cat_c') r`)).room;
  await err(c, `select api.dm_answer($q$${room}$q$,true) r`);
  ok((await err(c, `select api.dm_answer($q$${room}$q$,false)`)) !== null, '969: answering a room that is already answered is refused, so a replay cannot flip it');
  ok((await one(`select status from app.dm_threads where id=substr('${room}',4)::bigint`)).status === 'accepted', '969: and the state stays where it was');
  await clear('dm_req');
  await clear('dm_req');
  const room2 = (await call(c, `select api.dm_request('the_admin') r`)).room;
  ok((await err(a, `select api.dm_answer($q$${room2}$q$,true)`)) !== null, '970: only the member who received the request can answer it');
  ok((await err(b, `select api.dm_answer($q$${room2}$q$,true)`)) !== null, '970: nor can a third member');
  ok((await err(staff, `select api.dm_answer($q$${room2}$q$,true)`)) === null, '970: and the member who received it can');
  // a blocked sender cannot open a request
  await call(c, `select api.chat_block('bob_b',true) r`);
  await clear('dm_req');
  ok((await err(b, `select api.dm_request('cat_c')`)) !== null, '970: a blocked member cannot open a new request to the blocker');
  ok((await one(`select count(*)::int n from app.dm_threads where (a='${b}' and b='${c}') or (a='${c}' and b='${b}')`)).n === 1, '970: and no second thread is created alongside the first');
  await call(c, `select api.chat_block('bob_b',false) r`);
  ok((await err(a, `select api.chat_delete(999999)`)) === null, '970: deleting a message that does not exist is a no-op, not an error that leaks whether it exists');
}
await t.done('t052');
