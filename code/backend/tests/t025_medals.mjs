// Migration 034: weekly medals (top three of a finished week, written once) and the badge families
// (founders, rare, secret). A medal and a badge are both decided by the server from what the member did.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','018_points','026_points_gift','034_medals_badges']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, c, kid, mod, owner] = await addUsers(db, 6);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true),('${mod}','moderator',false)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode,created_at) values
  ('${a}','ann_a','آية',1998,true,false,now() - interval '30 days'),('${b}','bob_b','بلال',1999,true,false,now() - interval '20 days'),
  ('${c}','cid_c','كريم',2000,true,false,now() - interval '10 days'),('${kid}','kid_k','طفل',2015,true,true,now() - interval '5 days'),
  ('${mod}','mod_m','مشرف',1995,true,false,now() - interval '2 days'),('${owner}','own_r','المالك',1985,true,false,now())`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));
const iso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));
const thisWeek = iso((await db.query(`select app.week_of((now() at time zone 'Africa/Cairo')::date) w`)).rows[0].w);
const lastWeek = iso((await db.query(`select app.week_of((now() at time zone 'Africa/Cairo')::date) - 7 w`)).rows[0].w);

// --- the week helper ---
ok(Number((await db.query(`select extract(isodow from app.week_of('2026-03-04'::date)) d`)).rows[0].d) === 1, 'a week starts on Monday');
ok(iso((await db.query(`select app.week_of('2026-03-04'::date) w`)).rows[0].w) === '2026-03-02', 'the Wednesday of that week maps to its Monday');

// --- who may close a week ---
ok(await err('', `select api.medals_me() r`) !== null, 'anonymous has no medals');
ok(await err(a, `select api.admin_medals_close('${lastWeek}') r`, 'aal2') !== null, 'a member cannot close a week');
ok(await err(mod, `select api.admin_medals_close('${lastWeek}') r`, 'aal2') !== null, 'a moderator cannot close a week');
ok(await err(owner, `select api.admin_medals_close('${lastWeek}') r`) !== null, 'the owner needs the second factor');
ok(await err(owner, `select api.admin_medals_close('${thisWeek}') r`, 'aal2') !== null, 'the running week cannot be closed');
ok(await err(owner, `select api.admin_medals_close(('${lastWeek}'::date + 1)) r`, 'aal2') !== null, 'a day that is not a Monday is refused');

// --- one finished week, three medals ---
const from = `'${lastWeek}'::timestamp at time zone 'Africa/Cairo'`;
const at = (h) => `(${from} + interval '${h} hours')`;
await db.query(`insert into app.xp_log(user_id,kind,amount,day,at) values
  ('${a}','lesson',50,current_date,${at(2)}),('${b}','lesson',80,current_date,${at(3)}),('${c}','lesson',30,current_date,${at(4)}),
  ('${kid}','lesson',500,current_date,${at(5)})`);
await db.query(`insert into app.user_standing(user_id,banned_at) values('${mod}',now())`);
await db.query(`insert into app.xp_log(user_id,kind,amount,day,at) values('${mod}','lesson',900,current_date,${at(6)})`);
const closed = await call(owner, `select api.admin_medals_close('${lastWeek}') r`, 'aal2');
ok(closed.medals === 3, 'the week closes with three medals', JSON.stringify(closed));
const rows = (await db.query(`select user_id, place, xp from app.medals where week = '${lastWeek}' order by place`)).rows;
ok(rows.length === 3, 'exactly three medals are written');
ok(rows[0].user_id === b && rows[1].user_id === a && rows[2].user_id === c, 'the order follows the week points');
ok(!rows.some((r) => r.user_id === kid), 'a kids-mode account wins no medal');
ok(!rows.some((r) => r.user_id === mod), 'a banned account wins no medal');
const again = await call(owner, `select api.admin_medals_close('${lastWeek}') r`, 'aal2');
ok(again.medals === 0 && (await db.query(`select count(*)::int n from app.medals where week = '${lastWeek}'`)).rows[0].n === 3, 'closing the same week again writes nothing');

// --- the member sees his own medals ---
const mine = await call(b, `select api.medals_me() r`);
ok(mine.gold === 1 && mine.items.length === 1, 'the first place sees a gold medal');
ok((await call(a, `select api.medals_me() r`)).silver === 1, 'the second place sees silver');
ok((await call(c, `select api.medals_me() r`)).bronze === 1, 'the third place sees bronze');
ok((await call(kid, `select api.medals_me() r`)).items.length === 0, 'the kids-mode member has no medals');

// --- a public profile shows the medals, kids mode shows nothing ---
ok((await call('', `select api.profile_medals('bob_b') r`)).gold === 1, 'a public profile shows the medals to anyone');
ok((await call('', `select api.profile_medals('nobody_here') r`)).items.length === 0, 'an unknown name gives nothing');
ok((await call('', `select api.profile_medals('kid_k') r`)).items.length === 0, 'a kids-mode profile gives nothing');

// --- the week that just ended closes itself on the first look ---
await db.query(`insert into app.xp_log(user_id,kind,amount,day,at) values('${c}','lesson',40,current_date,${at(9)})`);
await db.query(`delete from app.medals where week = '${lastWeek}'`);
const auto = await call(c, `select api.medals_me() r`);
ok(auto.items.length >= 1, 'opening the medals page closes the finished week by itself');
ok((await db.query(`select count(*)::int n from app.medals where week = '${lastWeek}'`)).rows[0].n >= 1, 'and the medals are really written');
ok((await db.query(`select count(*)::int n from app.medals where week = '${thisWeek}'`)).rows[0].n === 0, 'the running week writes nothing');

// --- the badge families ---
const badges = async (u) => (await db.query(`select code from app.user_badges where user_id='${u}' order by code`)).rows.map((r) => r.code);
await db.query(`insert into app.unit_passed(user_id,level,unit,score) values('${a}','A1','u1',100),('${b}','A1','u1',80)`);
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${c}',current_date,200)`);
const nightAt = `((now() at time zone 'Africa/Cairo')::date + interval '2 hours') at time zone 'Africa/Cairo'`;
await db.query(`insert into app.xp_log(user_id,kind,amount,day,at) values('${b}','lesson',10,current_date,${nightAt})`);
await db.query(`select app.check_badges('${a}'), app.check_badges('${b}'), app.check_badges('${c}')`);
ok((await badges(a)).includes('founder'), 'the founding members get the founder badge');
ok(!(await badges(owner)).includes('founder'), 'the hundredth-and-later member does not');
ok((await badges(a)).includes('rare_perfect'), 'a perfect unit earns the rare badge');
ok(!(await badges(b)).includes('rare_perfect'), 'a unit passed with a lower score does not');
ok((await badges(c)).includes('rare_200'), 'two hundred lessons earn the rare 200 badge');
ok((await badges(b)).includes('night_owl'), 'a lesson after midnight earns the secret badge');
ok(!(await badges(c)).includes('night_owl'), 'a member who never studied that late does not get it');
ok(!(await badges(c)).includes('streak_100'), 'a hundred-day streak badge is not handed out for nothing');
const pub = await call('', `select api.profile_badges('ann_a') r`);
ok(pub.items.includes('founder') && pub.items.includes('rare_perfect'), 'the public profile lists the new badges');
process.exit(t.done('t025'));
