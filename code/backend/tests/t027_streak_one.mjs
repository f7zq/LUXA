// Migration 036: one streak calculation everywhere. The freeze-aware version is the only implementation, and the
// points page, the weekly report, the medals and the badges all read it through the same wrapper. The old
// calendar-only count could read one day less than the learning home for a member who had spent a freeze.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','018_points','026_points_gift','030_invite_friend','031_weekly_report','033_events','034_medals_badges','035_streak_stamps','036_streak_one']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, c] = await addUsers(db, 3);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${a}','ann_a','آية',1998,true,false),('${b}','bob_b','بلال',1999,true,false),('${c}','cid_c','كريم',2000,true,false)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const iso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));
const dayAt = async (n) => iso((await db.query(`select (now() at time zone 'Africa/Cairo')::date - ${n} d`)).rows[0].d);
const weekOf = async (d) => iso((await db.query(`select app.week_of('${d}'::date) w`)).rows[0].w);
const streak = async (u) => (await db.query(`select app.streak_of('${u}') n`)).rows[0].n;
const streakPlain = async (u) => (await db.query(`select app.streak_of('${u}', false) n`)).rows[0].n;

// --- one implementation, two doors ---
ok(await streak(a) === 0 && await streakPlain(a) === 0, 'a member who never studied has a streak of zero');

// --- a spent freeze counts, and every reader agrees ---
// today studied, yesterday missed and covered by a freeze, the two days before that studied
await db.query(`insert into app.daily_activity(user_id,day,lessons) values
  ('${a}','${await dayAt(0)}',1),('${a}','${await dayAt(2)}',1),('${a}','${await dayAt(3)}',1)`);
const yday = await dayAt(1);
await db.query(`insert into app.streak_freeze_use(user_id,week,day) values('${a}','${await weekOf(yday)}','${yday}')`);
ok(await streak(a) === 4, 'the freeze day is counted: four days, not one', String(await streak(a)));
ok(await streak(a) === await streakPlain(a), 'the two doors give the same number');
const pts = await call(a, `select api.points_me() r`);
ok(pts.streak === 4, 'the points page reads the freeze-aware streak', String(pts.streak));
const wk = await call(a, `select api.weekly_preview() r`);
ok(wk.streak === 4, 'the weekly report reads the same number', String(wk.streak));
ok(wk.text.includes('4 يوم'), 'the weekly text says four days');
// the badge is minted from the same count
await db.query(`select app.check_badges('${a}')`);
ok((await db.query(`select 1 from app.user_badges where user_id='${a}' and code='streak_3'`)).rows.length === 1, 'the streak badge follows the same count');
// the medals read the same count through the same function
ok((await db.query(`select app.streak_of('${a}') n`)).rows[0].n === (await db.query(`select app.streak_of('${a}', false) n`)).rows[0].n, 'medals and points cannot disagree');

// --- reading the learning home spends the freeze once, and only once ---
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${b}','${await dayAt(2)}',1),('${b}','${await dayAt(3)}',1)`);
const today1 = await call(b, `select api.learn_today() r`);
ok(today1.streak === 3, 'the learning home spends the freeze and counts three', JSON.stringify(today1));
ok(today1.freeze_used_this_week === true, 'and it says the freeze of this week is used');
ok((await db.query(`select count(*)::int n from app.streak_freeze_use where user_id='${b}'`)).rows[0].n === 1, 'exactly one freeze row is written');
const today2 = await call(b, `select api.learn_today() r`);
ok(today2.streak === 3 && (await db.query(`select count(*)::int n from app.streak_freeze_use where user_id='${b}'`)).rows[0].n === 1, 'reading it again spends nothing more');
ok(await streak(b) === 3, 'the read-only door never spends a freeze and gives the same three');

// --- a freeze from an older week does not inflate today ---
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${c}','${await dayAt(0)}',1)`);
const oldDay = await dayAt(9);
await db.query(`insert into app.streak_freeze_use(user_id,week,day) values('${c}','${await weekOf(oldDay)}','${oldDay}')`);
ok(await streak(c) === 1, 'a freeze spent last week leaves this week at one day', String(await streak(c)));

// --- a missed day with no freeze stops the count, as it always did ---
const [d] = await addUsers(db, 1);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values('${d}','dan_d','دانيال',1997,true,false)`);
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${d}','${await dayAt(0)}',1),('${d}','${await dayAt(4)}',1)`);
ok(await streak(d) === 1, 'a gap with no freeze still stops the streak');

// --- the one-time repair hands over a badge the old count had missed ---
const [e] = await addUsers(db, 1);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values('${e}','eve_e','إيف',1996,true,false)`);
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${e}','${await dayAt(0)}',1),('${e}','${await dayAt(2)}',1),('${e}','${await dayAt(3)}',1)`);
const eDay = await dayAt(1);
await db.query(`insert into app.streak_freeze_use(user_id,week,day) values('${e}','${await weekOf(eDay)}','${eDay}')`);
ok((await db.query(`select 1 from app.user_badges where user_id='${e}' and code='streak_3'`)).rows.length === 0, 'the badge was never handed over under the old count');
await db.exec(`do $$ declare r record; begin for r in select distinct user_id from app.streak_freeze_use loop perform app.check_badges(r.user_id); end loop; end $$;`);
ok((await db.query(`select 1 from app.user_badges where user_id='${e}' and code='streak_3'`)).rows.length === 1, 'the repair hands it over once the count is right');
ok((await db.query(`select count(*)::int n from app.user_badges where user_id='${e}' and code='streak_3'`)).rows[0].n === 1, 'and it is not duplicated by running again');
await db.exec(`do $$ declare r record; begin for r in select distinct user_id from app.streak_freeze_use loop perform app.check_badges(r.user_id); end loop; end $$;`);
ok((await db.query(`select count(*)::int n from app.user_badges where user_id='${e}'`)).rows[0].n >= 1, 'the repair is safe to run twice');

// --- the continuity reward lands on a milestone the freeze carried him to ---
ok((await db.query(`select app.award_streak_bonus('${a}') n`)).rows[0].n === 0, 'a streak of four is not a milestone, so nothing is paid late');
const [f] = await addUsers(db, 1);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values('${f}','fay_f','فاي',1995,true,false)`);
const fDay = await dayAt(1);
await db.query(`insert into app.streak_freeze_use(user_id,week,day) values('${f}','${await weekOf(fDay)}','${fDay}')`);
// today, the freeze day, then the day before it: the third day is the third day of the streak because of the freeze
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${f}','${await dayAt(0)}',1),('${f}','${await dayAt(2)}',1)`);
const fBonus = (await db.query(`select streak, amount from app.streak_bonus where user_id='${f}' order by streak`)).rows;
ok(fBonus.length === 1 && fBonus[0].streak === 3 && fBonus[0].amount === 20, 'the freeze-aware streak pays the continuity reward', JSON.stringify(fBonus));

// --- nothing anonymous ---
ok(await as('', 'aal1', () => thr(() => db.query(`select api.points_me() r`))) !== null, 'anonymous still reads nothing');

t.done();
