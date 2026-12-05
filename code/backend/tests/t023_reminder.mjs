// Migration 032: the daily study reminder the member sets himself — one a day, after his hour, only if he has not studied yet.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','015_feed','016_feed_tags','017_chat_notifications','018_points','032_daily_reminder']);
ok(true, 'migrations run twice (idempotent)');
const [a, b] = await addUsers(db, 2);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const today = `(now() at time zone 'Africa/Cairo')::date`;
const curHour = (await db.query(`select extract(hour from (now() at time zone 'Africa/Cairo'))::int h`)).rows[0].h;
const notes = async (u) => (await db.query(`select kind, body from app.notifications where user_id='${u}' order by id`)).rows;

ok(await err('', `select api.my_reminder() r`) !== null, 'anonymous has no reminder');
ok(await err('', `select api.set_reminder(9,true) r`) !== null, 'anonymous cannot set a reminder');
ok(await err('', `select api.reminder_check() r`) !== null, 'anonymous cannot run the check');
const d = await call(a, `select api.my_reminder() r`);
ok(d.hour === 20 && d.enabled === false && d.set === false, 'a member starts with no reminder and a sensible default hour');
ok(await err(a, `select api.set_reminder(24,true) r`) !== null, 'an hour past midnight is refused');
ok(await err(a, `select api.set_reminder(-1,true) r`) !== null, 'a negative hour is refused');
ok(await err(a, `select api.set_reminder(null,true) r`) !== null, 'an empty hour is refused');
const s1 = await call(a, `select api.set_reminder(9,true) r`);
ok(s1.hour === 9 && s1.enabled === true, 'a member picks his hour');
ok((await call(a, `select api.my_reminder() r`)).hour === 9, 'the hour comes back on the next read');
if (curHour < 23) {
  await call(a, `select api.set_reminder(${curHour + 1},true) r`);
  const early = await call(a, `select api.reminder_check() r`);
  ok(early.sent === false && early.reason === 'early', 'before the hour he picked, nothing is sent');
  ok((await notes(a)).length === 0, 'and nothing is written early');
}
await db.exec(`delete from app.notifications; delete from app.reminder_sent`);
await call(a, `select api.set_reminder(9,false) r`);
ok((await call(a, `select api.reminder_check() r`)).reason === 'off', 'a reminder that is switched off never fires');

// due now: the member sets the current hour and has not studied today
await call(a, `select api.set_reminder(${curHour},true) r`);
const r1 = await call(a, `select api.reminder_check() r`);
ok(r1.sent === true, 'at his hour, with nothing studied yet, the reminder goes out');
const n = await notes(a);
ok(n.length === 1 && n[0].kind === 'remind', 'the reminder is a notification of its own kind');
ok(n[0].body === 'وقت المذاكرة', 'the reminder text is fixed on the server');
const r2 = await call(a, `select api.reminder_check() r`);
ok(r2.sent === false && r2.reason === 'sent', 'one reminder a day, never two');
ok((await notes(a)).length === 1, 'and no second notification is written');

// studying first makes the reminder unnecessary
await db.exec(`delete from app.notifications; delete from app.reminder_sent`);
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${a}',${today},1)`);
const r3 = await call(a, `select api.reminder_check() r`);
ok(r3.sent === false && r3.reason === 'done', 'a member who already studied gets no reminder');
ok((await notes(a)).length === 0, 'and nothing is written');

// a muted kind records the day without writing
await db.query(`delete from app.daily_activity where user_id='${a}' and day=${today}`);
await db.query(`insert into app.notif_prefs(user_id,kind,muted) values('${a}','remind',true)`);
const r4 = await call(a, `select api.reminder_check() r`);
ok(r4.sent === false && r4.reason === 'muted', 'a muted reminder is not written');
ok((await notes(a)).length === 0, 'a muted member gets no notification');
ok((await db.query(`select count(*)::int n from app.reminder_sent where user_id='${a}'`)).rows[0].n === 1, 'the day is still marked so it cannot fire later');

// one member's reminder never touches another
await call(b, `select api.set_reminder(${curHour},true) r`);
await call(b, `select api.reminder_check() r`);
ok((await notes(a)).length === 0, 'another member being reminded does not write to this member');
ok((await notes(b)).length === 1, 'and that member gets his own reminder');
process.exit(t.done('t023'));
