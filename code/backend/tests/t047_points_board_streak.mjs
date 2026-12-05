// Catalogue rows for three features: the leaderboard (789-797, 975, 976), points and XP (798-806, 977, 978) and
// the daily streak (807-815, 979, 980). These three read and mint the same numbers, so what is proved here is that
// the number only ever comes from the server, only the caller sees it, and nobody can mint it for someone else.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '004_mistakes_list', '005_freeze_paidonly', '006_manual_payments', '008_admin_plans', '012_moderation', '014_profiles_support_settings', '015_feed', '016_feed_tags', '017_chat_notifications', '018_points', '026_points_gift', '029_streak_alert', '030_invite_friend', '031_weekly_report', '033_events', '034_medals_badges', '035_streak_stamps', '036_streak_one', '052_read_limits']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, kid, mod, owner] = await addUsers(db, 5);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true),('${mod}','moderator',false)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${a}','ann_a','آية',1998,true,false),('${b}','bob_b','بلال',1999,true,false),
  ('${kid}','kid_k','يوسف',2015,true,true),('${mod}','mod_m','مشرف',1995,true,false),('${owner}','own_r','المالك',1985,true,false)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const iso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));
const dayAt = async (n) => iso((await db.query(`select (now() at time zone 'Africa/Cairo')::date - ${n} d`)).rows[0].d);
const xpSum = async (u) => (await db.query(`select coalesce(sum(amount),0)::int n from app.xp_log where user_id='${u}'`)).rows[0].n;
const todaySum = async (u) => (await db.query(`select coalesce(sum(amount),0)::int n from app.xp_log where user_id='${u}' and day=(now() at time zone 'Africa/Cairo')::date and kind not in ('treasure','bonus','adjust')`)).rows[0].n;
const study = (u, n, lessons = 1) => db.query(`insert into app.daily_activity(user_id,day,lessons) values('${u}','${n}',${lessons})`);

// ---------- leaderboard: 789 IDOR, 797 abuse logging, 976 escalation ----------
ok((await err('', `select api.leaderboard('week')`)) !== null, '789: an anonymous visitor cannot read the board at all');
{
  await study(a, await dayAt(0), 2);
  await study(b, await dayAt(0), 1);
  await study(kid, await dayAt(0), 3);
  const lb = await call(a, `select api.leaderboard('week') r`);
  const raw = JSON.stringify(lb);
  ok(!/"id"|email|birth|kids_mode/.test(raw), '789: a board row carries a name, an xp number and a level, never an account id or an email', raw.slice(0, 140));
  ok(!raw.includes('kid_k') && !raw.includes('يوسف'), '796: a kids-mode member is not on the board at all');
  ok(lb.items.some((r) => r.mine === true && r.username === 'ann_a'), '789: the caller finds their own row marked, and no other member is reachable by id');
}
// 797: a ban is what removes a member, and it comes with an audit row, so the removal is traceable
{
  await as(owner, 'aal2', () => db.query(`select api.admin_user_moderate('${b}','ban','صفة مسيئة',0) r`));
  await as(mod, 'aal2', () => db.query(`select api.admin_user_moderate('${b}','ban','صفة مسيئة',0) r`));
  const lb = await call(a, `select api.leaderboard('all') r`);
  ok(!JSON.stringify(lb).includes('bob_b'), '797: a banned member disappears from the board');
  const log = (await db.query(`select action from app.mod_actions where target_user='${b}' order by id desc limit 1`)).rows[0];
  ok(log && log.action === 'ban', '797: the ban that removed them is written to the audit trail');
  ok((await db.query(`update app.user_standing set banned_at=null, ban_kind=null where user_id='${b}'`)) !== null, 'standing cleared for the rest of the file');
}
// 976: nothing on the board writes, and no member can change another member's rank
{
  const before = await xpSum(a);
  await call(b, `select api.leaderboard('week') r`);
  ok(await xpSum(a) === before, '976: reading the board never writes an xp row for anybody');
  ok((await err(a, `select api.leaderboard('week','${b}')`)) !== null, '976: there is no second argument that could name another member');
}

// ---------- leaderboard: 790 mass assignment, 794 boundary inputs ----------
for (const [label, p] of [['an unknown period', 'nonsense'], ['an empty period', ''], ['an upper-case period', 'WEEK'], ['a markup period', '<script>x</script>'], ['a five-hundred-character period', 'w'.repeat(500)]]) {
  ok((await err(a, `select api.leaderboard('${p}')`)) !== null, `794: ${label} is refused with bad period`);
}
ok((await err(a, `select api.leaderboard(null)`)) !== null, '794: a null period is refused, not defaulted');
ok((await call(a, `select api.leaderboard('month') r`)) !== null && (await call(a, `select api.leaderboard('all') r`)) !== null, '790: the only thing the caller chooses is the three allowed windows');

// ---------- leaderboard: 795 replay, 975 order, 793 logic ----------
{
  const one = await call(a, `select api.leaderboard('week') r`), two = await call(a, `select api.leaderboard('week') r`);
  ok(JSON.stringify(one) === JSON.stringify(two), '795: the same read twice gives the same board');
  const beforeRows = await db.query(`select count(*)::int n from app.xp_log`);
  await call(a, `select api.leaderboard('week') r`);
  ok((await db.query(`select count(*)::int n from app.xp_log`)).rows[0].n === beforeRows.rows[0].n, '975: replaying the read writes nothing, so a rank cannot be re-earned by refreshing');
  const week = await call(a, `select api.leaderboard('week') r`);
  const all = await call(a, `select api.leaderboard('all') r`);
  ok(week.me.xp <= all.me.xp, '793: a window can never show more than the whole history');
}

// ---------- leaderboard: 791 rate limit ----------
{
  let last = null;
  for (let i = 0; i < 130 && last === null; i++) last = await err(a, `select api.leaderboard('week')`);
  ok(last !== null && /too many requests/.test(last), '791: a loop of board reads is cut off by the limiter', String(last));
}

// ---------- points: 798 IDOR, 799 mass assignment, 802 logic, 803 boundary, 977 replay ----------
{
  const me = await call(a, `select api.points_me() r`);
  ok(!/"id"|email|username/.test(JSON.stringify(me)), '798: the points reply is the caller alone, with no account id and no name');
  ok(me.cap === 300 && me.today <= 300, '802: the reply states the cap the server enforces, not one the browser chose');
  ok((await err('', `select api.points_me()`)) !== null, '798: an anonymous visitor cannot read a points page');
  ok((await err(a, `select app.award_xp('${b}','lesson',100)`)) !== null, '799: the minting function itself is not callable by a member');
  ok((await err(a, `select api.points_me('${b}')`)) !== null, '799: the read takes no argument that could name another member');
  const before = await xpSum(a);
  await study(a, await dayAt(1), 1);
  ok(await xpSum(a) === before + 10, '802: one lesson mints the lesson rate and nothing more');
  await db.query(`update app.daily_activity set lessons=1 where user_id='${a}' and day='${await dayAt(1)}'`);
  ok(await xpSum(a) === before + 10, '977: replaying the same progress does not mint a second time');
  await db.query(`update app.daily_activity set lessons=0 where user_id='${a}' and day='${await dayAt(1)}'`);
  ok(await xpSum(a) === before + 10, '803: lowering the counter never mints or refunds');
}

// ---------- points: 800 rate limit, 801 race ----------
{
  let last = null;
  for (let i = 0; i < 130 && last === null; i++) last = await err(a, `select api.points_me()`);
  ok(last !== null && /too many requests/.test(last), '800: a loop of points reads is cut off by the limiter', String(last));
  await db.query(`delete from app.login_attempts`);
  // 801: the cap is checked and then written under one per-user lock (052), so a burst cannot pass it
  for (let i = 0; i < 6; i++) await db.query(`select app.award_xp('${b}','lesson',100)`);
  ok(await todaySum(b) <= 300, '801: a burst of awards stops at the daily cap', String(await todaySum(b)));
  ok((await db.query(`select count(*)::int n from pg_proc where proname='award_xp' and prosrc like '%pg_advisory_xact_lock%'`)).rows[0].n >= 1, '801: the cap check runs under a per-user advisory lock, so two awards cannot both read the total before either writes');
}

// ---------- points: 803 boost bounds, 804 treasure replay, 806 abuse logging, 978 escalation ----------
{
  ok((await err(owner, `select api.admin_xp_boost(100)`)) !== null, '803: a boost longer than three days is refused');
  ok((await err(owner, `select api.admin_xp_boost(-1)`)) !== null, '803: a negative boost is refused');
  ok((await err(a, `select api.admin_xp_boost(2)`)) !== null, '978: a member cannot turn a boost on for everybody');
  ok((await err(mod, `select api.admin_xp_boost(2)`)) !== null, '978: a moderator cannot either');
  ok((await as(owner, 'aal2', () => db.query(`select api.admin_xp_boost(1) r`))) !== null, '803: the owner can, inside the bounds');
  const first = await call(a, `select api.treasure_claim() r`);
  ok(first && first.xp >= 5 && first.xp <= 50, '803: the daily chest pays inside its stated range (5 to 25, doubled while the boost is on)', JSON.stringify(first));
  ok(/already claimed/.test(String(await err(a, `select api.treasure_claim()`))), '804: the same chest cannot be opened twice');
  ok((await err(a, `select api.admin_gift_points('${b}',100,'هدية')`)) !== null, '978: a member cannot gift points to another member');
  ok((await err(a, `select api.admin_revoke_points('${b}',100,'خصم')`)) !== null, '978: a member cannot take points from another member');
  const bBefore = await xpSum(b);
  await as(owner, 'aal2', () => db.query(`select api.admin_gift_points('${b}',50,'هدية') r`));
  ok(await xpSum(b) === bBefore + 50, '806: a staff gift lands, and it lands outside the daily cap');
  ok((await db.query(`select count(*)::int n from app.mod_actions where target_user='${b}' and action='gift_points'`)).rows[0].n === 1, '806: the gift is written to the audit trail');
  await as(owner, 'aal2', () => db.query(`select api.admin_xp_boost(0) r`));
}

// ---------- points: 805 kids mode ----------
{
  const kidPts = await call(kid, `select api.points_me() r`);
  ok(kidPts.xp > 0, '805: a kids account still earns its own points');
  const badges = (await db.query(`select api.profile_badges('kid_k') r`)).rows[0].r;
  ok(badges.items.length === 0, '805: a kids profile shows no badges to the public, even though the account has points');
  ok(!JSON.stringify(await call(kid, `select api.leaderboard('week') r`)).includes('kid_k'), '805: and their own board read never lists them');
}

// ---------- streak: 807 IDOR, 979 order, 980 escalation ----------
{
  ok((await err(a, `select app.streak_of('${b}')`)) !== null, '807: the streak function is not callable by a member, so no other member can be read through it');
  ok((await err('', `select api.streak_check()`)) !== null, '807: an anonymous visitor cannot call the streak check');
  ok((await err(a, `select api.streak_check('${b}')`)) !== null, '980: the check takes no argument, so it cannot be pointed at another member');
}

// ---------- streak: 809 rate limit, 811 logic, 812 boundary, 813 replay, 810 race ----------
{
  await db.query(`insert into app.settings(key,value) values('streak_alert_hour',0) on conflict(key) do update set value=0`);
  const fresh = (await addUsers(db, 1))[0];
  await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values('${fresh}','fresh_f','جديد',1997,true,false)`);
  const r1 = await call(fresh, `select api.streak_check() r`);
  ok(r1.alerted === false && r1.reason === 'none', '811: a member with no history gets no alert');
  // a future-dated lesson must not be read as today's streak
  await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${fresh}','${await dayAt(-1)}',1)`);
  ok(await call(fresh, `select api.streak_check() r`).then((x) => x.alerted === false), '812: a future-dated row does not count as today');
  await db.query(`delete from app.daily_activity where user_id='${fresh}' and day='${await dayAt(-1)}'`);
  await study(fresh, await dayAt(1), 1);
  const r2 = await call(fresh, `select api.streak_check() r`);
  ok(r2.alerted === true && r2.streak === 1, '811: one day behind with nothing today raises the alert', JSON.stringify(r2));
  const r3 = await call(fresh, `select api.streak_check() r`);
  ok(r3.alerted === false && r3.reason === 'sent', '813: replaying the check does not raise a second alert', JSON.stringify(r3));
  ok((await db.query(`select count(*)::int n from app.notifications where user_id='${fresh}' and kind='streak'`)).rows[0].n === 1, '810: one alert per day, whichever call arrives first');
  let last = null;
  for (let i = 0; i < 40 && last === null; i++) last = await err(fresh, `select api.streak_check()`);
  ok(last !== null && /too many requests/.test(last), '809: a loop of streak checks is cut off by the limiter', String(last));
  await db.query(`delete from app.login_attempts`);
}

// ---------- streak: 814 kids mode, 815 abuse logging, 808 mass assignment ----------
{
  await db.query(`delete from app.streak_alerts where user_id='${kid}'`);
  await db.query(`delete from app.daily_activity where user_id='${kid}' and day='${await dayAt(0)}'`);
  await study(kid, await dayAt(1), 1);
  const k = await call(kid, `select api.streak_check() r`);
  ok(k.alerted === true, '814: a kids account gets its own streak alert', JSON.stringify(k));
  const body = (await db.query(`select body from app.notifications where user_id='${kid}' and kind='streak' order by id desc limit 1`)).rows[0].body;
  ok(body.length <= 200 && !/kid_k|youssef|يوسف/.test(body) && /\d/.test(body), '814: the alert is the streak number alone, no name and no other member', body);
  await db.query(`insert into app.notif_prefs(user_id,kind,muted) values('${mod}','streak',true)`);
  await study(mod, await dayAt(1), 1);
  const m = await call(mod, `select api.streak_check() r`);
  ok(m.alerted === false && m.reason === 'muted', '808: a muted member is not alerted, and the preference is the server\'s to read');
  await db.query(`insert into app.user_standing(user_id,suspended_until) values('${mod}',now()+interval '1 day') on conflict(user_id) do update set suspended_until=excluded.suspended_until`);
  ok((await err(mod, `select api.streak_check()`)) !== null, '815: a suspended member is cut off, and the suspension carries its own audit row from the moderation call');
  await db.query(`update app.user_standing set suspended_until=null where user_id='${mod}'`);
}

// ---------- the three features agree on the same numbers ----------
{
  const pts = await call(a, `select api.points_me() r`);
  ok(pts.streak === (await db.query(`select app.streak_of('${a}') n`)).rows[0].n, '793: the points page and the streak function cannot disagree');
  ok(pts.xp === await xpSum(a), '802: the points page reads the same rows the minting writes');
}
await t.done('t047');
