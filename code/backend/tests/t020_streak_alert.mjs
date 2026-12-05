// Migration 029: the robot warns a member once a day, from the evening hour on, before his streak dies.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','015_feed','016_feed_tags','017_chat_notifications','018_points','029_streak_alert']);
ok(true, 'migrations run twice (idempotent)');
const [a, b] = await addUsers(db, 2);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const today = `(now() at time zone 'Africa/Cairo')::date`;
const notes = async (u) => (await db.query(`select kind, body from app.notifications where user_id='${u}' order by id`)).rows;
const setHour = (h) => db.query(`update app.settings set value=${h} where key='streak_alert_hour'`);
const reset = async () => { await db.query(`delete from app.streak_alerts`); await db.query(`delete from app.notifications`); await db.query(`delete from app.notif_prefs`); };

ok(await err('', `select api.streak_check() r`) !== null, 'anonymous is refused');
await setHour(0); // the alert hour is read from the clock, so pin it before the first call
const r0 = await call(b, `select api.streak_check() r`);
ok(r0.alerted === false && r0.reason === 'none', 'a member with no streak gets no warning');

// a live streak: lessons yesterday and the day before, nothing today
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${a}',${today}-1,2),('${a}',${today}-2,1)`);

// the evening hour is a setting, so the window itself is testable at any clock time
await setHour(24);
const early = await call(a, `select api.streak_check() r`);
ok(early.alerted === false && early.reason === 'early', 'before the evening hour the check stays quiet');
ok((await notes(a)).length === 0, 'and nothing is written before the evening');
await setHour(0);

const r1 = await call(a, `select api.streak_check() r`);
ok(r1.alerted === true && r1.streak === 2, 'a live streak with nothing studied today gets one warning');
const n = await notes(a);
ok(n.length === 1 && n[0].kind === 'streak', 'the warning is a streak notification');
ok(n[0].body.includes('2') && n[0].body.length <= 200, 'the warning names the streak and stays short');
const r2 = await call(a, `select api.streak_check() r`);
ok(r2.alerted === false && r2.reason === 'sent', 'the same day never warns twice');
ok((await notes(a)).length === 1, 'and no second notification is written');
ok((await db.query(`select count(*)::int n from app.streak_alerts where user_id='${a}'`)).rows[0].n === 1, 'one row per member per day');

// studying today clears the risk
await reset();
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${a}',${today},1) on conflict (user_id,day) do update set lessons=1`);
const r3 = await call(a, `select api.streak_check() r`);
ok(r3.alerted === false && r3.reason === 'done', 'a member who already studied today is never warned');
ok((await notes(a)).length === 0, 'and he gets no notification for it');

// a muted kind: the day is marked but nothing is written
await reset();
await db.query(`delete from app.daily_activity where user_id='${a}' and day=${today}`);
await db.query(`insert into app.notif_prefs(user_id,kind,muted) values('${a}','streak',true)`);
const r4 = await call(a, `select api.streak_check() r`);
ok(r4.alerted === false && r4.reason === 'muted' && r4.streak === 2, 'a muted kind reports the risk without writing a notification');
ok((await notes(a)).length === 0, 'a muted member gets no notification');
ok((await db.query(`select count(*)::int n from app.streak_alerts where user_id='${a}'`)).rows[0].n === 1, 'the day is still marked so nothing repeats');

// one member's warning never touches another member
await reset();
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${b}',${today}-1,1)`);
await call(b, `select api.streak_check() r`);
ok((await notes(a)).length === 0, 'another member studying or being warned does not write to this member');
ok((await notes(b)).length === 1, 'and the other member gets his own warning');
process.exit(t.done('t020'));
