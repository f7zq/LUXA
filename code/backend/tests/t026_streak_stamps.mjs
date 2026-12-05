// Migration 035: the daily stamp (the seven-day strip beside the streak) and the continuity reward
// (bonus XP the first time a streak reaches three, seven or thirty days, once per day per milestone).
// The strip is read from the same rows the streak counts, and the reward is decided by the server from those rows.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','018_points','026_points_gift','030_invite_friend','033_events','034_medals_badges','035_streak_stamps']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, c, mod, owner] = await addUsers(db, 5);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true),('${mod}','moderator',false)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode,created_at) values
  ('${a}','ann_a','آية',1998,true,false,now() - interval '40 days'),('${b}','bob_b','بلال',1999,true,false,now() - interval '30 days'),
  ('${c}','cid_c','كريم',2000,true,false,now() - interval '20 days'),('${mod}','mod_m','مشرف',1995,true,false,now() - interval '3 days'),
  ('${owner}','own_r','المالك',1985,true,false,now())`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));
const iso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));
const today = iso((await db.query(`select (now() at time zone 'Africa/Cairo')::date d`)).rows[0].d);
const dayAt = async (n) => iso((await db.query(`select (now() at time zone 'Africa/Cairo')::date - ${n} d`)).rows[0].d);
// Study n days in a row, oldest first, so the streak grows on every insert exactly as a real member's would.
const study = async (u, days) => {
  for (let n = days - 1; n >= 0; n--) {
    const d = await dayAt(n);
    await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${u}','${d}',1)`);
  }
};
// Older consecutive days, used to grow an existing streak to the next milestone.
const studyOlder = async (u, from, to) => {
  for (let n = to; n >= from; n--) {
    const d = await dayAt(n);
    await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${u}','${d}',1)`);
  }
};
const bonusRows = async (u) => (await db.query(`select day, streak, amount from app.streak_bonus where user_id='${u}' order by day, streak`)).rows;
const xpBonus = async (u) => (await db.query(`select coalesce(sum(amount),0)::int n from app.xp_log where user_id='${u}' and kind='bonus'`)).rows[0].n;

// --- nobody anonymous ---
ok(await err('', `select api.week_stamps() r`) !== null, 'anonymous has no stamps');
ok(await err('', `select api.streak_bonus_view() r`) !== null, 'anonymous sees no reward amounts');

// --- the strip, before any study ---
const empty = await call(a, `select api.week_stamps() r`);
ok(Array.isArray(empty.days) && empty.days.length === 7, 'the strip has seven days', JSON.stringify(empty.days));
ok(iso(empty.days[0].day) === iso(empty.week_start), 'the strip starts on the first day of the week');
ok(Number((await db.query(`select extract(isodow from '${iso(empty.week_start)}'::date) d`)).rows[0].d) === 1, 'the week starts on Monday');
ok(empty.days.filter((d) => d.today).length === 1 && iso(empty.days.find((d) => d.today).day) === today, 'exactly one day is today');
ok(empty.days.every((d) => d.studied === false), 'no day is marked before any study');
ok(empty.streak === 0, 'the streak is zero');

// --- three days in a row pays the first milestone once ---
await study(b, 3);
const three = await call(b, `select api.week_stamps() r`);
ok(three.streak === 3, 'three days in a row is a streak of three', String(three.streak));
ok(three.days.filter((d) => d.studied).length >= 3, 'the studied days are marked on the strip');
const paid3 = await bonusRows(b);
ok(paid3.length === 1 && paid3[0].streak === 3 && paid3[0].amount === 20, 'the third day pays the default twenty once', JSON.stringify(paid3));
ok(await xpBonus(b) === 20, 'the twenty are real XP rows');
await db.query(`update app.daily_activity set lessons = lessons + 1 where user_id='${b}' and day='${today}'`);
ok((await bonusRows(b)).length === 1, 'studying again the same day pays nothing more');

// --- the milestone only pays on the day it is reached ---
ok(Number((await db.query(`select app.award_streak_bonus('${b}') n`)).rows[0].n) === 0, 'asking again the same day pays nothing');
{ const d4 = await dayAt(3); await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${b}','${d4}',1)`); }
ok(await Number((await db.query(`select app.award_streak_bonus('${b}') n`)).rows[0].n) === 0, 'a day that makes the streak four pays nothing');

// --- seven and thirty, reached one after the other ---
await study(c, 3);
await db.query(`select app.award_streak_bonus('${c}')`);
await studyOlder(c, 3, 6);
await db.query(`select app.award_streak_bonus('${c}')`);
await studyOlder(c, 7, 29);
await db.query(`select app.award_streak_bonus('${c}')`);
ok((await call(c, `select api.week_stamps() r`)).streak === 30, 'the thirty-day run reads as a streak of thirty');
const paid30 = await bonusRows(c);
ok(paid30.length === 3, 'a thirty-day run pays exactly three times', JSON.stringify(paid30));
ok(paid30.map((r) => r.streak).join(',') === '3,7,30', 'the three milestones are three, seven and thirty');
ok(paid30.reduce((s, r) => s + r.amount, 0) === 220, 'the defaults pay 20 + 50 + 150');
ok(await xpBonus(c) === 220, 'all of it lands as bonus XP');
const strip30 = await call(c, `select api.week_stamps() r`);
ok(strip30.streak === 30, 'the strip agrees with the streak number');
const past = strip30.days.filter((d) => iso(d.day) <= today);
ok(strip30.days.filter((d) => d.studied).length === past.length, 'every day of this week that has happened is marked');
ok(strip30.days.filter((d) => iso(d.day) > today).every((d) => d.studied === false), 'a day still to come is never marked');
ok(strip30.days.find((d) => d.today).studied === true, 'today is marked once he studied');
ok(strip30.next_at === null && strip30.next_xp === 0, 'past the last milestone nothing more is promised');

// --- the next target beside the strip ---
const next3 = await call(a, `select api.week_stamps() r`);
ok(next3.next_at === 3 && next3.next_xp === 20, 'a member with no streak is told the first target');
await study(a, 3);
const next7 = await call(a, `select api.week_stamps() r`);
ok(next7.next_at === 7 && next7.next_xp === 50, 'at three the next target is seven');

// --- the member sees what he was paid ---
ok((await call(c, `select api.streak_bonus_view() r`)).paid === 220, 'the member sees his continuity total');
ok((await call(a, `select api.streak_bonus_view() r`)).three === 20, 'the member sees the current amounts');

// --- the owner edits the amounts, and the panel is the only way ---
ok(await err(a, `select api.admin_streak_bonus(100,200,300) r`, 'aal2') !== null, 'a member cannot set the amounts');
ok(await err(mod, `select api.admin_streak_bonus(100,200,300) r`, 'aal2') !== null, 'a moderator cannot set the amounts');
ok(await err(owner, `select api.admin_streak_bonus(100,200,300) r`) !== null, 'the owner needs the second factor');
ok(await err(owner, `select api.admin_streak_bonus(-1,0,0) r`, 'aal2') !== null, 'a negative amount is refused');
ok(await err(owner, `select api.admin_streak_bonus(0,0,5000) r`, 'aal2') !== null, 'an absurd amount is refused');
const set = await call(owner, `select api.admin_streak_bonus(0,70,0) r`, 'aal2');
ok(set.seven === 70 && set.three === 0, 'the owner sets the amounts', JSON.stringify(set));
ok((await call(a, `select api.streak_bonus_view() r`)).three === 0, 'a zero amount reads back as off');
ok((await db.query(`select count(*)::int n from app.settings_audit where key='streak_bonus'`)).rows[0].n >= 1, 'the change is audited');
ok((await db.query(`select value from app.settings where key='streak_bonus_seven'`)).rows[0].value === 70, 'the setting is stored');

// --- a zero amount turns that milestone off ---
const [d] = await addUsers(db, 1);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values('${d}','dan_d','دانيال',1997,true,false)`);
await study(d, 3);
ok((await bonusRows(d)).length === 0, 'a milestone set to zero pays nothing');

// --- the reward is outside the daily cap, so a heavy day never eats it ---
await db.query(`update app.settings set value = 20 where key='streak_bonus_three'`);
const [e] = await addUsers(db, 1);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values('${e}','eve_e','إيف',1996,true,false)`);
await db.query(`insert into app.xp_log(user_id,kind,amount) values('${e}','lesson',300)`);
await study(e, 3);
ok((await bonusRows(e)).length === 1 && (await bonusRows(e))[0].amount === 20, 'the bonus is paid on a day already at the cap');

t.done();
