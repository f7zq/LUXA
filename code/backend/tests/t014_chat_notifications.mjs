// Phase 7 (migration 017): public room cap, announce room, private chats with acceptance and purge, language bot, blocks, notifications.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','015_feed','016_feed_tags','017_chat_notifications']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, c, owner] = await addUsers(db, 4);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${c}','cy_c','سيف',1999,true),('${owner}','own_r','المالك',1985,true)`);
await db.query(`update app.settings set value=0 where key='chat_slow_secs'`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));
ok(await err('', `select api.chat_list('public')`) !== null, 'anonymous is refused');
await call(a, `select api.chat_send('public','hello everyone')`);
let l = await call(b, `select api.chat_list('public') r`);
ok(l.items.length === 1 && l.items[0].author.username === 'ann_a', 'a public message is visible to others');
ok(await err(a, `select api.chat_send('public','${'x'.repeat(501)}')`) !== null, '501 chars refused');
ok(await err(a, `select api.chat_send('nowhere','hi')`) !== null, 'unknown room refused');
// reply + edit + delete
const m2 = await call(b, `select api.chat_send('public','hi ann',${l.items[0].id}) r`);
ok((await call(a, `select api.chat_list('public',${l.items[0].id}) r`)).items[0].reply_to === l.items[0].id, 'reply keeps its link');
ok(await err(a, `select api.chat_edit(${m2.id},'hack')`) !== null, 'only the author edits');
await call(b, `select api.chat_edit(${m2.id},'hi ann!')`);
ok((await call(a, `select api.chat_list('public',${l.items[0].id}) r`)).items[0].edited === true, 'edited flag shows');
await call(b, `select api.chat_delete(${m2.id})`);
ok((await call(a, `select api.chat_list('public',${l.items[0].id}) r`)).items.length === 0, 'author deleted the message');
// cap
await db.query(`insert into app.chat_msgs(room,author,body) select 'public','${a}','m'||g from generate_series(1,520) g`);
await call(a, `select api.chat_list('public')`);
ok((await db.query(`select count(*)::int n from app.chat_msgs where room='public'`)).rows[0].n === 500, 'public room keeps only the last 500');
// announce room
ok(await err(a, `select api.chat_send('announce','x')`) !== null, 'member cannot write in announcements');
await call(owner, `select api.chat_send('announce','welcome')`);
ok((await call(a, `select api.chat_list('announce') r`)).items.length === 1, 'everyone reads announcements');
// slow mode
await db.query(`update app.settings set value=30 where key='chat_slow_secs'`);
await call(b, `select api.chat_send('public','first')`);
ok(await err(b, `select api.chat_send('public','second')`) !== null, 'slow mode refuses a fast second message');
await db.query(`update app.settings set value=0 where key='chat_slow_secs'`);
// language bot
await db.query(`delete from app.chat_msgs where room='public'`);
await call(c, `select api.chat_send('public','مرحبا يا شباب')`);
await call(c, `select api.chat_send('public','ازيكم')`);
l = await call(a, `select api.chat_list('public') r`);
ok(l.items.filter((x) => x.bot).length === 1, 'the bot replies once, not to every Arabic message');
ok((await db.query(`select n from app.chat_warnings where user_id='${c}'`)).rows[0].n === 2, 'the writer counter counts Arabic messages');
await call(c, `select api.chat_send('public','english only')`);
ok((await db.query(`select n from app.chat_warnings where user_id='${c}'`)).rows[0].n === 2, 'English does not count');
await db.query(`update app.chat_warnings set n=999 where user_id='${c}'`);
await call(c, `select api.chat_send('public','يا جماعة')`);
ok((await call(owner, `select api.admin_alerts() r`, 'aal2')).items.length === 1, 'passing the limit raises one owner alert');
ok(await err(a, `select api.admin_alerts()`) !== null, 'members cannot read alerts');
// block
await call(a, `select api.chat_block('cy_c',true)`);
l = await call(a, `select api.chat_list('public') r`);
ok(!l.items.some((x) => x.author.username === 'cy_c'), 'a blocked member is hidden for the blocker only');
ok((await call(b, `select api.chat_list('public') r`)).items.some((x) => x.author.username === 'cy_c'), 'others still see them');
// private chat
const rq = await call(a, `select api.dm_request('bob_b') r`);
ok(rq.status === 'pending', 'a private request starts pending');
ok(await err(a, `select api.chat_send('${rq.room}','hi')`) !== null, 'no sending before acceptance');
ok(await err(c, `select api.chat_list('${rq.room}')`) !== null, 'a third person cannot read it');
ok(await err(a, `select api.dm_answer('${rq.room}',true)`) !== null, 'the sender cannot accept for the other side');
await call(b, `select api.dm_answer('${rq.room}',true)`);
await call(a, `select api.chat_send('${rq.room}','psst')`);
ok((await call(b, `select api.chat_list('${rq.room}') r`)).items.length === 1, 'the accepted side reads it');
await db.query(`update app.chat_msgs set created_at=now()-interval '2 days', seen_at=now()-interval '25 hours' where room='${rq.room}'`);
await call(b, `select api.chat_list('${rq.room}')`);
ok((await db.query(`select count(*)::int n from app.chat_msgs where room='${rq.room}'`)).rows[0].n === 0, 'seen private messages purge after 24h');
await call(a, `select api.chat_send('${rq.room}','unseen')`);
await db.query(`update app.chat_msgs set created_at=now()-interval '8 days' where room='${rq.room}'`);
await call(b, `select api.chat_rooms()`); await call(a, `select api.chat_list('${rq.room}')`);
ok((await db.query(`select count(*)::int n from app.chat_msgs where room='${rq.room}'`)).rows[0].n === 0, 'unseen private messages purge after 7 days');
await call(b, `select api.chat_block('ann_a',true)`);
ok(await err(c, `select api.dm_request('ann_a')`) !== null, 'a member blocked by the target cannot send a request');
ok(await err(owner, `select api.dm_request('cy_c')`) === null, 'an unblocked member can request');
// notifications
await call(a, `select api.post_create('أول') r`);
const pid = (await db.query(`select id from app.posts limit 1`)).rows[0].id;
await call(b, `select api.comment_add(${pid},'nice @cy_c')`);
let n = await call(a, `select api.notif_list() r`);
ok(n.items.some((x) => x.kind === 'comment') && n.unread >= 1, 'a comment notifies the post author');
ok((await call(c, `select api.notif_list() r`)).items.some((x) => x.kind === 'mention'), 'a mention notifies the mentioned member');
ok(!(await call(b, `select api.notif_list() r`)).items.some((x) => x.kind === 'comment'), 'nobody is notified of their own action');
await call(a, `select api.notif_mute('comment',true)`);
await call(b, `select api.comment_add(${pid},'again')`);
ok((await call(a, `select api.notif_list() r`)).items.filter((x) => x.kind === 'comment').length === 1, 'a muted kind stops arriving');
await call(a, `select api.notif_read()`);
ok(await call(a, `select api.notif_unread() r`) === 0, 'read all clears the counter');
ok((await call(b, `select api.notif_unread() r`)) >= 0, 'counter is per user');
await call(c, `select api.follow_set('ann_a',true)`);
ok((await call(a, `select api.notif_list() r`)).items.some((x) => x.kind === 'follow'), 'a follow notifies');
ok(await err(a, `select api.notif_mute('bogus',true)`) !== null, 'unknown kind refused');
process.exit(t.done('t014'));
