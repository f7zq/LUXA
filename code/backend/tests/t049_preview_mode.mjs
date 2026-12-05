// Migration 057: the preview exception. With the switch off (the default everywhere) a staff account still needs the
// second factor; with it on, the same account does not, and the member screen is told so it can drop the warning.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '004_mistakes_list', '005_freeze_paidonly', '006_manual_payments', '008_admin_plans', '012_moderation', '014_profiles_support_settings', '015_feed', '016_feed_tags', '017_chat_notifications', '018_points', '021_report_comment', '026_points_gift', '029_streak_alert', '030_invite_friend', '033_events', '034_medals_badges', '035_streak_stamps', '036_streak_one', '037_teams', '038_team_challenges', '044_kids_payment', '046_kids_lock', '048_kids_games_mode', '050_public_pages', '051_account_retention', '052_read_limits', '053_close_surface_gaps', '055_public_reads_volatile', '056_close_account_limit', '057_preview_mode']);
const [owner, member] = await addUsers(db, 2);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values('${owner}','own_r','المالك',1985,true),('${member}','mem_m','عضو',1999,true)`);
const as = asUser(db);
const call = (u, aal, sql) => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, aal, sql) => as(u, aal, () => thr(() => db.query(sql)));

ok((await db.query(`select app.preview_mode() p`)).rows[0].p === false, 'the switch is off when nothing set it, so production keeps the rule');
ok((await err(owner, 'aal1', `select api.admin_site_settings()`)) !== null, 'with the switch off an owner without the second factor is refused');
ok((await call(owner, 'aal2', `select api.admin_site_settings()`)) !== null, 'and served with it');
ok((await call(owner, 'aal1', `select api.me() r`)).preview === false, 'the member screen is told the switch is off');

await db.query(`insert into app.settings_text(key,value) values('preview_mode','1')`);
ok((await db.query(`select app.preview_mode() p`)).rows[0].p === true, 'the switch turns on from one row');
ok((await call(owner, 'aal1', `select api.admin_site_settings()`)) !== null, 'with the switch on the same owner is served without the second factor');
ok((await call(owner, 'aal1', `select api.me() r`)).preview === true, 'and the member screen reads the flag, so the warning strip is not shown');

await db.query(`update app.settings_text set value='0' where key='preview_mode'`);
ok((await err(owner, 'aal1', `select api.admin_site_settings()`)) !== null, 'turning it off again restores the rule at once');
ok((await err(member, 'aal1', `select api.admin_site_settings()`)) !== null, 'a plain member is refused either way, switch on or off');
await t.done('t049');
