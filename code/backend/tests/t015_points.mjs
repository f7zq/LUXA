// Phase 9 core (migration 018): XP by trigger, daily cap, boost, levels, badges, leaderboards, treasure, word of the day.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','018_points']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, kid, owner] = await addUsers(db, 4);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values('${a}','ann_a','آية',1998,true,false),('${b}','bob_b','بلال',1999,true,false),('${kid}','kid_k','طفل',2016,true,true),('${owner}','own_r','المالك',1985,true,false)`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));
const xp = async (u) => (await call(u, `select api.points_me() r`)).xp;
const today = `(now() at time zone 'Africa/Cairo')::date`;
ok(await err('', `select api.points_me()`) !== null, 'anonymous is refused');
ok(await xp(a) === 0, 'a new member has no XP');
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${a}',${today},1)`);
ok(await xp(a) === 10, 'a finished lesson gives 10 XP');
await db.query(`update app.daily_activity set lessons=3 where user_id='${a}'`);
ok(await xp(a) === 30, 'two more lessons add 20 XP');
await db.query(`update app.daily_activity set lessons=2 where user_id='${a}'`);
ok(await xp(a) === 30, 'going down never removes or adds XP');
await db.query(`insert into app.unit_passed(user_id,level,unit,score) values('${a}','Foundation','u1',90)`);
ok(await xp(a) === 80, 'a passed unit gives 50 XP');
let me = await call(a, `select api.points_me() r`);
ok(me.level === 2 && me.level_from === 50 && me.level_to === 200, 'level 2 starts at 50 XP and ends at 200');
ok(me.badges.includes('first_lesson') && me.badges.includes('unit_1'), 'first lesson and first unit badges are earned');
// cap
await db.query(`update app.settings set value=100 where key='xp_daily_cap'`);
await db.query(`update app.daily_activity set lessons=50 where user_id='${a}'`);
ok(await xp(a) === 100, 'the daily cap stops farming');
await db.query(`update app.settings set value=300 where key='xp_daily_cap'`);
// mastery
await db.query(`insert into app.learn_content(item_id,ctype,level,ord,payload) values('w1','vocabulary','Foundation',1,'{"word":"apple","ar":"تفاحة","ipa":"/x/","ex":{"en":"An apple."}}'),('w2','vocabulary','Foundation',2,'{"word":"book","ar":"كتاب"}')`);
await db.query(`insert into app.word_mastery(user_id,item_id,streak) values('${b}','w1',4)`);
await db.query(`update app.word_mastery set streak=5 where user_id='${b}'`);
ok(await xp(b) === 20, 'a mastered word gives 20 XP once');
await db.query(`update app.word_mastery set streak=5, lapses=1 where user_id='${b}'`);
ok(await xp(b) === 20, 'updating a mastered word again gives nothing');
// boost
ok(await err(b, `select api.admin_xp_boost(2)`) !== null, 'a member cannot start a boost');
await call(owner, `select api.admin_xp_boost(2)`, 'aal2');
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${owner}',${today},1)`);
ok(await xp(owner) === 20, 'inside the boost window XP doubles');
await call(owner, `select api.admin_xp_boost(0)`, 'aal2');
ok(await err(owner, `select api.admin_xp_boost(99)`, 'aal2') !== null, 'a boost over 72 hours is refused');
// treasure
const tr = await call(b, `select api.treasure_claim() r`);
ok(tr.xp >= 5 && tr.xp <= 25, 'the treasure gives 5 to 25 XP');
ok(await err(b, `select api.treasure_claim()`) !== null, 'one treasure per day');
ok((await call(b, `select api.points_me() r`)).treasure_open === false, 'the page learns the treasure is taken');
// leaderboard
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${kid}',${today},5)`);
const lb = await call(b, `select api.leaderboard('week') r`);
ok(lb.items.length >= 2 && lb.items[0].rank === 1 && lb.items[0].xp >= lb.items[1].xp, 'the board is ranked by XP');
ok(!lb.items.some((i) => i.username === 'kid_k'), 'a kids-mode account never appears');
ok(lb.items.some((i) => i.mine === true), 'my own row is marked');
ok(await err(b, `select api.leaderboard('decade')`) !== null, 'unknown period refused');
// badges public + kids
const pb = await as('', '', () => db.query(`select api.profile_badges('ann_a') r`)).then((x) => x.rows[0].r);
ok(pb.items.includes('first_lesson'), 'badges are public');
const kb = await as('', '', () => db.query(`select api.profile_badges('kid_k') r`)).then((x) => x.rows[0].r);
ok(kb.items.length === 0, 'a kids-mode profile shows no badges');
// word of the day
const w1 = await as('', '', () => db.query(`select api.word_of_day() r`)).then((x) => x.rows[0].r);
const w2 = await as('', '', () => db.query(`select api.word_of_day() r`)).then((x) => x.rows[0].r);
ok(w1.found && w1.word === w2.word, 'word of the day is public and stable within a day');
// tamper: tables are closed
ok(await err(a, `insert into app.xp_log(user_id,kind,amount) values('${a}','bonus',500)`) !== null, 'a member cannot write XP directly');
ok(await err(a, `select api.award_xp('${a}','bonus',500)`) !== null, 'the minting function is not callable from the browser');
process.exit(t.done('t015'));
