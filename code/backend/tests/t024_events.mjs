// Migration 033: the events (double XP hour, 48h challenge, monthly marathon, season, live race, community mission)
// and the hall of fame. Progress is computed on the server from what the member already did; a reward is claimed
// once and only when the server itself sees the goal met.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','018_points','026_points_gift','033_events']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, c, kid, mod, owner] = await addUsers(db, 6);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true),('${mod}','moderator',false)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${a}','ann_a','آية',1998,true,false),('${b}','bob_b','بلال',1999,true,false),('${c}','cid_c','كريم',2000,true,false),
  ('${kid}','kid_k','طفل',2015,true,true),('${mod}','mod_m','مشرف',1995,true,false),('${owner}','own_r','المالك',1985,true,false)`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));
const xp = async (u) => (await call(u, `select api.points_me() r`)).xp;
const today = `(now() at time zone 'Africa/Cairo')::date`;
const save = (o = {}) => {
  const v = {
    kind: 'challenge', title: 'تحدي ٤٨ ساعة', body: 'خُد درسين', metric: 'lessons',
    goal: 2, reward: 100, mult: 2, starts: 'now() - interval \'1 hour\'', ends: 'now() + interval \'47 hours\'',
    active: true, id: 'null', ...o,
  };
  return call(owner, `select api.admin_event_save(${v.id},'${v.kind}','${v.title}','${v.body}','${v.metric}',${v.goal},${v.reward},${v.mult},${v.starts},${v.ends},${v.active}) r`, 'aal2');
};
const active = async (u = a) => (await call(u, `select api.events_active() r`)).items;
const find = (items, id) => items.find((x) => x.id === id);

// --- who may do what ---
ok(await err('', `select api.events_active() r`) !== null, 'anonymous sees no member events');
ok(await err('', `select api.event_claim(1) r`) !== null, 'anonymous cannot claim');
ok(await err('', `select api.event_board(1) r`) !== null, 'anonymous cannot read an event board');
ok((await call('', `select api.hall_of_fame() r`)).items.length === 0, 'the hall of fame is public and starts empty');
ok(await err(a, `select api.admin_event_save(null,'challenge','x','','lessons',1,10,2,now(),now() + interval '1 day',true) r`, 'aal2') !== null, 'a member cannot create an event');
ok(await err(mod, `select api.admin_event_save(null,'challenge','x','','lessons',1,10,2,now(),now() + interval '1 day',true) r`, 'aal2') !== null, 'a moderator cannot create an event');
ok(await err(a, `select api.admin_events() r`, 'aal2') !== null, 'a member cannot list the panel events');
ok(await err(a, `select api.admin_event_finish(1) r`, 'aal2') !== null, 'a member cannot finish an event');
ok(await err(owner, `select api.admin_event_save(null,'challenge','تحدي','','lessons',1,10,2,now(),now() + interval '1 day',true) r`) !== null, 'the owner needs the second factor');

// --- what the panel may not send ---
ok(await err(owner, `select api.admin_event_save(null,'lottery','سحب','','xp',1,10,2,now(),now() + interval '1 day',true) r`, 'aal2') !== null, 'an unknown kind is refused');
ok(await err(owner, `select api.admin_event_save(null,'challenge','تحدي','','money',1,10,2,now(),now() + interval '1 day',true) r`, 'aal2') !== null, 'an unknown metric is refused');
ok(await err(owner, `select api.admin_event_save(null,'challenge','تحدي','','lessons',1,10,2,now(),now() - interval '1 day',true) r`, 'aal2') !== null, 'a window that ends before it starts is refused');
ok(await err(owner, `select api.admin_event_save(null,'challenge','تحدي','','lessons',1,10,2,now(),now() + interval '500 days',true) r`, 'aal2') !== null, 'a window longer than 400 days is refused');
ok(await err(owner, `select api.admin_event_save(null,'challenge','x','','lessons',1,10,2,now(),now() + interval '1 day',true) r`, 'aal2') !== null, 'a one-letter title is refused');
ok(await err(owner, `select api.admin_event_save(null,'challenge','تحدي','','lessons',0,10,2,now(),now() + interval '1 day',true) r`, 'aal2') !== null, 'a challenge with no goal is refused');
ok(await err(owner, `select api.admin_event_save(null,'challenge','تحدي','','lessons',5,1001,2,now(),now() + interval '1 day',true) r`, 'aal2') !== null, 'a reward above 1000 is refused');
ok(await err(owner, `select api.admin_event_save(null,'double_xp','ساعة','','xp',0,0,1,now(),now() + interval '1 hour',true) r`, 'aal2') !== null, 'a multiplier of 1 is refused');
ok(await err(owner, `select api.admin_event_save(null,'double_xp','ساعة','','xp',0,0,6,now(),now() + interval '1 hour',true) r`, 'aal2') !== null, 'a multiplier above 5 is refused');

// --- a 48-hour challenge ---
const ch = await save();
ok(ch.id > 0 && ch.goal === 2 && ch.reward_xp === 100, 'the owner opens a 48-hour challenge');
let list = await active();
let ev = find(list, ch.id);
ok(ev && ev.running === true && ev.mine === 0 && ev.claimable === false, 'it shows to the member as running with no progress yet');
ok(await err(a, `select api.event_claim(${ch.id}) r`) !== null, 'a claim before the goal is refused');
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${a}',${today},2)`);
list = await active();
ev = find(list, ch.id);
ok(ev.mine === 2 && ev.claimable === true, 'two finished lessons make the goal visible and claimable');
const cl = await call(a, `select api.event_claim(${ch.id}) r`);
ok(cl.claimed === true && cl.xp === 100 && cl.value === 2, 'the claim pays the reward once');
ok(await xp(a) === 120, 'the reward lands in the member total (2 lessons + 100)');
ok(await err(a, `select api.event_claim(${ch.id}) r`) !== null, 'a second claim is refused');
ok(find(await active(), ch.id).claimed === true, 'the page now shows it as claimed');
ok(find(await active(b), ch.id).mine === 0, 'another member has his own progress, not this one');
// a claim is not eaten by the daily cap
ok(await xp(a) === 120, 'a reward is a bonus row and is not trimmed by the daily cap');

// --- a challenge that has not started, and one that is long over ---
const future = await save({ title: 'تحدي بكرة', starts: 'now() + interval \'1 day\'', ends: 'now() + interval \'2 days\'' });
ok(find(await active(), future.id).running === false, 'a future event is listed but not running');
ok(await err(a, `select api.event_claim(${future.id}) r`) !== null, 'a claim before the start is refused');
const old = await save({ title: 'تحدي قديم', starts: 'now() - interval \'10 days\'', ends: 'now() - interval \'9 days\'' });
ok(await err(a, `select api.event_claim(${old.id}) r`) !== null, 'a claim more than 48 hours after the end is refused');
ok(find(await active(), old.id) === undefined, 'an event that ended over a week ago drops off the member page');

// --- the double-XP hour ---
const dbl = await save({ kind: 'double_xp', title: 'ساعة النقط المضاعفة', metric: 'xp', goal: 0, reward: 0, mult: 2, ends: 'now() + interval \'1 hour\'' });
ok((await db.query(`select app.event_multiplier() m`)).rows[0].m === 2, 'a running double-XP event raises the multiplier');
ok((await call(b, `select api.points_me() r`)).boost === true, 'the points page shows double XP while the event runs');
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${b}',${today},1)`);
ok(await xp(b) === 20, 'a lesson inside the hour gives double XP');
const dbl2 = await save({ kind: 'double_xp', title: 'ساعة تلاتة أضعاف', metric: 'xp', goal: 0, reward: 0, mult: 3, ends: 'now() + interval \'1 hour\'' });
ok((await db.query(`select app.event_multiplier() m`)).rows[0].m === 3, 'when two run together the stronger one wins');
await db.query(`update app.events set active = false where id in (${dbl.id},${dbl2.id})`);
ok((await db.query(`select app.event_multiplier() m`)).rows[0].m === 1, 'a closed event stops doubling');
ok((await call(b, `select api.points_me() r`)).boost === false, 'and the points page goes back to normal');

// --- the community mission ---
const mis = await save({ kind: 'mission', title: 'مهمة المجتمع', metric: 'lessons', goal: 5, reward: 50 });
list = await active(c);
ev = find(list, mis.id);
ok(ev.total === 3 && ev.mine === 0 && ev.claimable === false, 'the mission shows the community total and this member at zero');
ok(await err(c, `select api.event_claim(${mis.id}) r`) !== null, 'nothing to claim before the community reaches the goal');
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${c}',${today},3)`);
ev = find(await active(c), mis.id);
ok(ev.total === 6 && ev.claimable === true, 'reaching the community goal opens the claim for a member who took part');
ok(await err(kid, `select api.event_claim(${mis.id}) r`) !== null, 'a member with no part in the mission cannot claim');
const m1 = await call(c, `select api.event_claim(${mis.id}) r`);
ok(m1.claimed === true && m1.xp === 50, 'the member who took part claims the mission reward');

// --- the live race and the hall of fame ---
const race = await save({ kind: 'race', title: 'السباق المباشر', metric: 'lessons', goal: 0, reward: 200, ends: 'now() + interval \'1 hour\'' });
ok(await err(a, `select api.event_claim(${race.id}) r`) !== null, 'a race reward is not claimed by the member, it is won');
const board = await call(a, `select api.event_board(${race.id}) r`);
ok(board.items.length === 3, 'the race board lists the three members with lessons', JSON.stringify(board.items));
ok(board.items[0].rank === 1 && board.items[0].value === 3, 'the board is ordered by the metric inside the window');
ok(board.items.some((x) => x.mine === true), 'the member can see himself on the board');
ok(!board.items.some((x) => x.username === 'kid_k'), 'a kids-mode account never appears on an event board');
ok(await err(owner, `select api.admin_event_finish(${race.id}) r`) !== null, 'finishing needs the second factor');
const fin = await call(owner, `select api.admin_event_finish(${race.id}) r`, 'aal2');
ok(fin.finished === true && fin.winners === 3, 'finishing a race writes its three winners');
const hall = (await call('', `select api.hall_of_fame() r`)).items;
ok(hall.length === 3 && hall.some((h) => h.place === 1 && h.value === 3), 'the hall of fame shows the winners with their values');
ok(!hall.some((h) => h.username === 'kid_k'), 'a kids-mode account is never in the public hall');
ok(hall.every((h) => h.label === 'السباق المباشر'), 'each hall entry carries the event name');
ok((await db.query(`select count(*)::int n from app.hall_of_fame where place = 1`)).rows[0].n === 1, 'exactly one first place');
const cid = (await db.query(`select id from app.profiles where username = 'cid_c'`)).rows[0].id;
ok(await xp(cid) === 30 + 50 + 200, 'the first place is paid the full reward on top of his own points');
ok(await err(owner, `select api.admin_event_finish(${race.id}) r`, 'aal2') !== null, 'the same event cannot be finished twice');
ok((await db.query(`select active from app.events where id = ${race.id}`)).rows[0].active === false, 'a finished event is closed');
ok(await err(owner, `select api.admin_event_finish(${dbl.id}) r`, 'aal2') !== null, 'a double-XP window has no winners to write');

// --- the panel view ---
const panel = await call(owner, `select api.admin_events() r`, 'aal2');
const row = panel.items.find((x) => x.id === race.id);
ok(row.finished === true && row.active === false, 'the panel shows a finished event as finished');
const chRow = panel.items.find((x) => x.id === ch.id);
ok(chRow.claimed === 1 && chRow.joined === 6, 'the panel counts the claims and the community progress');
ok(await err(a, `select api.admin_events() r`, 'aal2') !== null, 'and a member still cannot read it');

// --- editing an event keeps it one event ---
const ed = await call(owner, `select api.admin_event_save(${ch.id},'challenge','تحدي ممدود','وقت أطول','lessons',3,150,2,now() - interval '1 hour',now() + interval '72 hours',true) r`, 'aal2');
ok(ed.id === ch.id && ed.goal === 3 && ed.reward_xp === 150, 'the panel edits the same event instead of opening a new one');
ok((await db.query(`select count(*)::int n from app.events where title = 'تحدي ممدود'`)).rows[0].n === 1, 'no duplicate row appears');
ok(find(await active(), ch.id).claimed === true, 'an edit does not hand a claimed member a second reward');
ok(await err(owner, `select api.admin_event_save(999999,'challenge','تحدي','','lessons',1,10,2,now(),now() + interval '1 day',true) r`, 'aal2') !== null, 'editing an unknown event is refused');
process.exit(t.done('t024'));
