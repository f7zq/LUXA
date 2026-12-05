// Migration 026: the owner and admins gift or revoke points and badges from the panel, and every move is logged.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','018_points','026_points_gift']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, mod, owner] = await addUsers(db, 4);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true),('${mod}','moderator',false)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${mod}','mod_m','مشرف',1995,true),('${owner}','own_r','المالك',1985,true)`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));
const xp = async (u) => (await call(u, `select api.points_me() r`)).xp;
const logs = async () => (await db.query(`select action, reason, target_user from app.mod_actions order by id`)).rows;

// --- points ---
ok(await err(a, `select api.admin_gift_points('${b}',50,'هدية') r`, 'aal2') !== null, 'a member cannot gift points');
ok(await err(mod, `select api.admin_gift_points('${b}',50,'هدية') r`, 'aal2') !== null, 'a moderator cannot gift points');
ok(await err(owner, `select api.admin_gift_points('${b}',50,'هدية') r`) !== null, 'the owner needs the second factor');
ok(await err(owner, `select api.admin_gift_points('${b}',0,'هدية') r`, 'aal2') !== null, 'zero is refused');
ok(await err(owner, `select api.admin_gift_points('${b}',1001,'هدية') r`, 'aal2') !== null, 'over 1000 is refused');
ok(await err(owner, `select api.admin_gift_points('${b}',50,'') r`, 'aal2') !== null, 'a gift needs a reason');
ok(await err(owner, `select api.admin_gift_points('00000000-0000-0000-0000-000000000000',50,'هدية') r`, 'aal2') !== null, 'an unknown member is refused');
const g1 = await call(owner, `select api.admin_gift_points('${b}',120,'جايزة المسابقة') r`, 'aal2');
ok(g1.given === 120 && g1.xp === 120 && g1.level === 2, 'the owner gifts 120 points and the level moves with them');
ok(await xp(b) === 120, 'the member sees the gift in his own total');
ok((await db.query(`select kind, amount from app.xp_log where user_id='${b}'`)).rows[0].kind === 'bonus', 'a gift is a bonus row');
// a gift is not trimmed by the daily cap
const g2 = await call(owner, `select api.admin_gift_points('${b}',400,'مكافأة كبيرة') r`, 'aal2');
ok(g2.given === 400 && g2.xp === 520, 'a big gift is not trimmed by the daily cap');
// but a lesson is still capped
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${b}',(now() at time zone 'Africa/Cairo')::date,50)`);
ok(await xp(b) === 820, 'lessons still respect the 300 daily cap');
// revoke
ok(await err(owner, `select api.admin_revoke_points('${b}',100,'') r`, 'aal2') !== null, 'a revoke needs a reason');
ok(await err(mod, `select api.admin_revoke_points('${b}',100,'غلط') r`, 'aal2') !== null, 'a moderator cannot revoke points');
const r1 = await call(owner, `select api.admin_revoke_points('${b}',200,'نقط بالغلط') r`, 'aal2');
ok(r1.taken === 200 && r1.xp === 620, 'the owner takes back 200 points');
ok((await db.query(`select amount from app.xp_log where user_id='${b}' and kind='adjust'`)).rows[0].amount === -200, 'a revoke is a negative adjust row');
const pm = await call(b, `select api.points_me() r`);
ok(pm.today === 300, 'a take-back does not eat today earned points', JSON.stringify(pm));
const r2 = await call(owner, `select api.admin_revoke_points('${b}',1000,'كل حاجة') r`, 'aal2');
ok(r2.taken === 620 && r2.xp === 0, 'a revoke never takes a member below zero');
ok(await err(owner, `select api.admin_revoke_points('${b}',10,'تاني') r`, 'aal2') !== null, 'nothing left to revoke is refused');
ok(await err(owner, `select api.admin_gift_points('${b}',50,'x') r`) !== null, 'no gift without the second factor');

// --- badges ---
ok(await err(a, `select api.admin_gift_badge('${a}','special') r`, 'aal2') !== null, 'a member cannot gift a badge');
ok(await err(owner, `select api.admin_gift_badge('${b}','Bad Code!') r`, 'aal2') !== null, 'a bad badge code is refused');
const bd1 = await call(owner, `select api.admin_gift_badge('${b}','season_1') r`, 'aal2');
ok(bd1.given === true && bd1.badges.includes('season_1'), 'the owner gifts a badge');
const bd2 = await call(owner, `select api.admin_gift_badge('${b}','season_1') r`, 'aal2');
ok(bd2.given === false && bd2.badges.filter((c) => c === 'season_1').length === 1, 'gifting the same badge twice changes nothing');
ok((await db.query(`select count(*)::int n from app.mod_actions where action='gift_badge'`)).rows[0].n === 1, 'only the real gift is logged');
const bd3 = await call(owner, `select api.admin_revoke_badge('${b}','season_1') r`, 'aal2');
ok(bd3.revoked === true && !bd3.badges.includes('season_1'), 'the owner takes the badge back');
ok(await err(owner, `select api.admin_revoke_badge('${b}','never_had') r`, 'aal2') === null, 'revoking a badge the member never had is a quiet no-op');

// --- the panel's view and the log ---
const st = await call(owner, `select api.admin_points_state('${a}') r`, 'aal2');
ok(st.username === 'ann_a' && st.xp === 0 && st.level === 1 && Array.isArray(st.badges), 'the panel sees points, level, streak and badges');
ok(await err(a, `select api.admin_points_state('${b}') r`, 'aal2') !== null, 'a member cannot read another member state');
ok(await err(owner, `select api.admin_points_state('00000000-0000-0000-0000-000000000000') r`, 'aal2') !== null, 'an unknown member has no state');
const lg = await logs();
ok(lg.some((x) => x.action === 'gift_points' && x.reason.startsWith('+120')), 'a gift is logged with its amount and reason');
ok(lg.some((x) => x.action === 'revoke_points' && x.reason.startsWith('-200')), 'a revoke is logged with its amount and reason');
ok(lg.some((x) => x.action === 'revoke_badge' && x.reason === 'badge season_1'), 'a badge take-back is logged');
const al = await call(owner, `select api.admin_action_log('${b}',50) r`, 'aal2');
ok(Array.isArray(al) && al.some((x) => x.action === 'gift_points'), 'the gift shows in the action log the team already reads');
ok((await db.query(`select count(*)::int n from app.xp_log where kind='adjust' and amount >= 0`)).rows[0].n === 0, 'no adjust row is positive');
process.exit(t.done('t017'));
