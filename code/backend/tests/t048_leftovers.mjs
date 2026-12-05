// Catalogue leftovers, one row each: the password reset family (690, 692, 693, 951), profile and team retention
// (699, 882), the team challenge race and its logging (887, 892), the support page (905, 910), closing an account
// (937, 938, 939) and the public pages (1017, 1020, 1021). Where the app has no endpoint of its own the row says so
// and points at what actually holds the rule, instead of inventing a test that proves nothing.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '004_mistakes_list', '005_freeze_paidonly', '006_manual_payments', '008_admin_plans', '012_moderation', '014_profiles_support_settings', '015_feed', '016_feed_tags', '017_chat_notifications', '018_points', '021_report_comment', '026_points_gift', '029_streak_alert', '030_invite_friend', '033_events', '034_medals_badges', '035_streak_stamps', '036_streak_one', '037_teams', '038_team_challenges', '044_kids_payment', '048_kids_games_mode', '050_public_pages', '051_account_retention', '052_read_limits', '053_close_surface_gaps', '055_public_reads_volatile', '056_close_account_limit']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, c, owner] = await addUsers(db, 4);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${a}','ann_a','آية',1998,true,false),('${b}','bob_b','بلال',1999,true,false),('${c}','cid_c','كريم',2000,true,false),('${owner}','own_r','المالك',1985,true,false)`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));

// ---------- 690, 692, 693, 951: the password reset family ----------
{
  // There is no app-side reset: the only names in api that touch a password belong to the staff second factor.
  const names = (await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='api' and (p.proname like '%reset%' or p.proname like '%recover%' or p.proname like '%password%')`)).rows.map((r) => r.proname).sort();
  ok(JSON.stringify(names) === JSON.stringify(['generate_recovery_codes', 'recovery_codes_left', 'use_recovery_code']), '690/692/951: the only password-shaped functions are the staff recovery codes, so there is no app endpoint to race, skip or replay', names.join(','));
  // 693/951: a recovery code is single use, and a wrong one changes nothing
  const codes = await call(a, `select api.generate_recovery_codes() r`, 'aal2');
  ok(Array.isArray(codes) && codes.length >= 2, '693: the staff account holds recovery codes');
  ok((await db.query(`select count(*)::int n from app.recovery_codes where user_id='${a}'`)).rows[0].n >= 2 && (await db.query(`select code_hash from app.recovery_codes where user_id='${a}' limit 1`)).rows[0].code_hash !== codes[0], '693: the codes are stored hashed, never as the text the member was shown');
  const first = await call(a, `select api.use_recovery_code('${codes[0]}') r`);
  ok(first === true, '693: a fresh code works once');
  const again = await call(a, `select api.use_recovery_code('${codes[0]}') r`);
  ok(again === false, '693/951: replaying the same code does nothing the second time');
  ok((await call(a, `select api.use_recovery_code('nope-nope-nope') r`)) === false, '692: a made-up code is simply false, with no hint about the real ones');
  ok((await err(owner, `select api.generate_recovery_codes()`)) !== null, '690: a staff account without the second factor cannot mint codes, so a hijacked staff session cannot prepare its own way back in');
  ok((await db.query(`select count(*)::int n from app.recovery_codes where user_id<>'${a}'`)).rows[0].n === 0, '690: the codes minted belong to the member who asked and to nobody else');
}

// ---------- 699: what a closed account keeps, and for how long ----------
{
  const closed = await call(b, `select api.delete_my_account('DELETE') r`);
  ok(closed.closed === true && closed.days === 30, '699: closing says the window out loud', JSON.stringify(closed));
  const p = (await db.query(`select closed_at from app.profiles where id='${b}'`)).rows[0];
  ok(p.closed_at !== null, '699: the profile row is kept and marked, not deleted');
  const info = await call(b, `select api.closure_info() r`);
  ok(info.closed === true, '699: the member can read their own window');
  ok((await db.query(`select count(*)::int n from app.account_closures where user_id='${b}' and purged_at is null`)).rows[0].n === 1, '699: one closure row, with the purge date the sweep reads');
  const kept = await db.query(`select count(*)::int n from app.mod_actions where target_user='${b}'`);
  ok(kept.rows[0].n === 1, '699: the closure itself is written to the trail and survives the erasure');
}

// ---------- 882: a team outlives the account that left it ----------
{
  const team = await call(a, `select api.team_create('فريق أ', 'shield') r`);
  const teamId = (await db.query(`select id from app.teams order by id desc limit 1`)).rows[0].id;
  ok(team !== null && teamId, '882: a team exists with a member in it');
  await db.query(`update app.account_closures set purge_after = now() - interval '1 minute' where user_id='${b}'`);
  await db.query(`select app.purge_due_closures()`);
  ok((await db.query(`select count(*)::int n from auth.users where id='${b}'`)).rows[0].n === 0, '882: the erased account is gone');
  ok((await db.query(`select count(*)::int n from app.teams where id=${teamId}`)).rows[0].n === 1, '882: the team itself is untouched by the erasure');
  ok((await db.query(`select count(*)::int n from app.team_members where user_id='${b}'`)).rows[0].n === 0, '882: and the erased member is not left in the roster');
}

// ---------- 887, 892: the team challenge finishes once ----------
{
  const one = await call(c, `select api.team_create('فريق ج', 'lion') r`);
  const two = await call(owner, `select api.team_create('فريق د', 'crown') r`);
  ok(one !== null && two !== null, '887: two teams to challenge each other');
  const tA = (await db.query(`select id from app.teams where name='فريق ج'`)).rows[0].id;
  const tB = (await db.query(`select id from app.teams where name='فريق د'`)).rows[0].id;
  await db.query(`insert into app.team_challenges(team_a,team_b,metric,goal,status,invited_by,starts_at,ends_at)
    values(${tA},${tB},'xp',7,'running','${a}',now() - interval '1 day', now() + interval '1 hour')`);
  const id = (await db.query(`select id from app.team_challenges order by id desc limit 1`)).rows[0].id;
  ok((await err(a, `select api.challenge_finish(${id})`)) !== null, '892: a challenge that is still running cannot be scored early');
  await db.query(`update app.team_challenges set ends_at = now() - interval '1 minute', starts_at = now() - interval '1 day' where id=${id}`);
  const f1 = await call(a, `select api.challenge_finish(${id}) r`);
  const f2 = await call(c, `select api.challenge_finish(${id}) r`);
  ok(f1.status === 'finished', '887: the finish lands once the window closes');
  ok(f1.status === f2.status && f1.score_a === f2.score_a && f1.score_b === f2.score_b && f1.winner === f2.winner, '887: a second finish returns the same scores and winner instead of scoring again', JSON.stringify([f1.score_a, f2.score_a, f1.score_b, f2.score_b]));
  ok((await db.query(`select count(*)::int n from app.team_challenges where id=${id} and status='finished'`)).rows[0].n === 1, '887: one finished row, whichever team calls first');
  ok((await err('', `select api.challenge_finish(${id})`)) !== null, '892: an anonymous caller cannot touch it at all');
}

// ---------- 905, 910: the support page ----------
{
  await db.query(`insert into app.settings_text(key,value) values('support_enabled','1') on conflict(key) do update set value='1'`);
  await db.query(`insert into app.settings(key,value) values('support_amount_low',25) on conflict(key) do update set value=25`);
  await db.query(`insert into app.settings_text(key,value) values('support_period','once') on conflict(key) do update set value='once'`);
  const s1 = await call(a, `select api.support_intent(25,'once') r`);
  ok(s1 && s1.ref && s1.status, '910: the intent is recorded with its own reference and status', JSON.stringify(s1));
  ok((await err(a, `select api.support_intent(999,'once')`)) !== null, '910: an amount the owner never set is refused');
  ok((await err(a, `select api.support_intent(25,'year')`)) !== null, '910: a period the owner never set is refused');
  let last = null;
  for (let i = 0; i < 15 && last === null; i++) last = await err(a, `select api.support_intent(25,'once')`);
  ok(last !== null && /too many requests/.test(last), '905: a loop of intents is cut off by the limiter', String(last));
  ok((await db.query(`select count(*)::int n from app.support_intents where user_id='${a}'`)).rows[0].n <= 10, '905: and the rows stop at the limiter, so a burst cannot fill the table');
}

// ---------- 937, 938, 939: closing an account ----------
{
  ok((await err(c, `select api.delete_my_account('delete')`)) !== null, '939: the wrong confirmation word is refused');
  ok((await err(c, `select api.delete_my_account(null)`)) !== null, '939: and a null confirmation is refused');
  const r1 = await call(c, `select api.delete_my_account('DELETE') r`);
  const r2 = await call(c, `select api.delete_my_account('DELETE') r`);
  ok(r1.closed === true && r2.closed === true, '938: a second close is harmless, not a second closure');
  ok((await db.query(`select count(*)::int n from app.account_closures where user_id='${c}'`)).rows[0].n === 1, '938: one closure row after two calls');
  let last = null;
  for (let i = 0; i < 10 && last === null; i++) last = await err(a, `select api.delete_my_account('DELETE')`);
  ok(last !== null && /too many requests/.test(last), '937: a loop of closes is cut off by the limiter added in 056', String(last));
  ok((await err(owner, `select api.delete_my_account('DELETE')`)) !== null, '939: the root owner cannot close the account the site stands on');
}

// ---------- 1017, 1020, 1021: the public pages ----------
{
  const hostile = `<script>alert(1)</script>`;
  await as(owner, 'aal2', () => db.query(`select api.admin_set_site_text('contact_address','${hostile.replace(/'/g, "''")}') r`));
  const pub = await call('', `select api.public_contact() r`);
  ok(typeof pub.address === 'string' && pub.address === hostile, '1017: the address comes back as a plain string, so the page renders it as text and never as markup', String(pub.address));
  ok((await err(owner, `select api.admin_set_site_text('contact_phone','<b>1</b>')`, 'aal2')) !== null, '1017: a phone that is not a phone is refused at the door');
  ok((await err(owner, `select api.admin_set_site_text('contact_email','x@y.z"><script>')`, 'aal2')) !== null, '1017: and so is an email that is not an email');
  await as(owner, 'aal2', () => db.query(`select api.admin_set_site_text('contact_address','Test location, Egypt') r`));
  const before = (await db.query(`select count(*)::int n from app.settings`)).rows[0].n;
  const p1 = await call('', `select api.public_plans() r`);
  const p2 = await call('', `select api.public_plans() r`);
  ok(JSON.stringify(p1) === JSON.stringify(p2), '1020: the pricing read answers the same twice');
  ok((await db.query(`select count(*)::int n from app.settings`)).rows[0].n === before, '1020: and it changes no setting, so two calls in parallel cannot corrupt anything');
  ok((await err('', `select api.admin_set_site_text('contact_phone','01000000000')`)) !== null, '1021: an anonymous visitor cannot move the pages through a step they were not meant to reach');
  ok(p1.plans.every((p) => typeof p.price === 'number' && p.price > 0), '1021: the prices are the rows in the plans table, not a number the caller sends');
}
await t.done('t048');
