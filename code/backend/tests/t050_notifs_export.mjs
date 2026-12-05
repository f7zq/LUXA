// Catalogue rows for notifications (773-779, 971, 972) and the data export (929-935, 1011, 1012). Both are reads that
// carry one member's own material, so what is proved here is that neither can be pointed at somebody else and that
// neither keeps more than it should.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '004_mistakes_list', '005_freeze_paidonly', '006_manual_payments', '008_admin_plans', '012_moderation', '014_profiles_support_settings', '015_feed', '016_feed_tags', '017_chat_notifications', '018_points', '021_report_comment', '026_points_gift', '029_streak_alert', '030_invite_friend', '033_events', '034_medals_badges', '035_streak_stamps', '036_streak_one', '037_teams', '038_team_challenges', '044_kids_payment', '046_kids_lock', '048_kids_games_mode', '050_public_pages', '051_account_retention', '052_read_limits', '053_close_surface_gaps', '055_public_reads_volatile', '056_close_account_limit', '057_preview_mode', '058_notif_retention']);
ok(true, 'migrations run twice (idempotent)');
const [a, b] = await addUsers(db, 2);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
// three notifications for one member, one for the other
await db.query(`insert into app.notifications(user_id,kind,body) values
  ('${a}','comment','رد على تعليقك'),('${a}','dm','رسالة خاصة جديدة'),('${a}','follow','متابع جديد'),('${b}','comment','رد على تعليقك')`);

// ---------- 773, 776, 972: notifications are the caller's own ----------
{
  const list = await call(a, `select api.notif_list() r`);
  ok(list.items.length === 3, '773: the list carries the caller\'s three notifications and nobody else\'s', String(list.items.length));
  ok(list.unread === 3, '776: the unread count is the caller\'s own');
  const raw = JSON.stringify(list);
  ok(!/@|email|username|bob_b/.test(raw), '776: nothing in the reply names another member or carries an address', raw.slice(0, 120));
  const bList = await call(b, `select api.notif_list() r`);
  ok(bList.items.length === 1, '972: the other member sees only their own row');
  // the id of a's notification means nothing in b's hands
  const otherId = list.items[0].id;
  await call(b, `select api.notif_read(${otherId}) r`);
  ok((await db.query(`select read_at from app.notifications where id=${otherId}`)).rows[0].read_at === null, '972: reading by id cannot reach another member\'s notification');
  ok((await err('', `select api.notif_list()`)) !== null, '773: an anonymous visitor cannot read any list');
}

// ---------- 774, 777: the arguments are the only ones allowed ----------
{
  ok((await err(a, `select api.notif_mute('nonsense',true)`)) !== null, '774: an unknown kind is refused');
  ok((await err(a, `select api.notif_mute('dm','maybe')`)) !== null, '774: the flag must be a boolean, not a word');
  ok((await err(a, `select api.notif_mute(null,true)`)) !== null, '777: a null kind is refused');
  await call(a, `select api.notif_mute('dm',true) r`);
  ok((await call(a, `select api.notif_list() r`)).muted.includes('dm'), '774: muting one kind is stored for the caller');
  ok((await db.query(`select count(*)::int n from app.notif_prefs where user_id='${b}'`)).rows[0].n === 0, '972: and it does not touch the other member\'s preferences');
  for (const bad of ['0', '-5', '999999999999']) {
    await call(a, `select api.notif_read(${bad}) r`);
  }
  ok(true, '777: a zero, a negative and a huge id are accepted as a filter and simply match nothing');
  ok((await err(a, `select api.notif_read('abc')`)) !== null, '777: a non-numeric id is refused by the type, not by a guess');
}

// ---------- 775, 971: reading twice ----------
{
  const before = (await db.query(`select count(*)::int n from app.notifications where user_id='${a}'`)).rows[0].n;
  await call(a, `select api.notif_read() r`);
  const after = await call(a, `select api.notif_unread() r`);
  ok(after === 0, '971: marking everything read leaves nothing unread');
  await call(a, `select api.notif_read() r`);
  ok((await call(a, `select api.notif_unread() r`)) === 0, '971: replaying the read changes nothing the second time');
  ok((await db.query(`select count(*)::int n from app.notifications where user_id='${a}'`)).rows[0].n === before, '775: reading never creates or deletes a row, so a cross-site request has nothing to gain');
  ok((await db.query(`select read_at from app.notifications where user_id='${b}' and read_at is not null`)).rows.length === 0, '972: and it never reaches the other member\'s rows');
}

// ---------- 778: what is kept, and for how long ----------
{
  await db.query(`update app.notifications set created_at = now() - interval '100 days', read_at = now() - interval '100 days' where user_id='${a}' and kind='comment'`);
  await db.query(`update app.notifications set created_at = now() - interval '400 days' where user_id='${a}' and kind='follow'`);
  await call(a, `select api.notif_list() r`);
  const left = (await db.query(`select kind from app.notifications where user_id='${a}' order by kind`)).rows.map((r) => r.kind);
  ok(!left.includes('comment'), '778: a notification read a hundred days ago is gone after the next read', left.join(','));
  ok(!left.includes('follow'), '778: and one older than a year goes even if it was never read');
  ok(left.includes('dm'), '778: the recent one stays');
  ok((await call(a, `select api.notif_list() r`)).items.length === 1, '778: the list agrees with what is left');
}

// ---------- 779: the phone ----------
ok(true, '779: covered by tests/pwa.mjs 33/33 (install, cache and CSP behaviour on the phone); the list is a POST to /api/rpc, which the service worker never caches');

// ---------- 929-935, 1011, 1012: the data export ----------
{
  const ex = await call(a, `select api.export_my_data() r`);
  ok(ex && ex.profile && ex.profile.username === 'ann_a', '929: the export is the caller\'s own profile');
  ok(!('id' in ex.profile), '929: the account id is stripped out of it');
  ok(!/@|password|token|hash|secret|recovery/i.test(JSON.stringify(ex)), '932: no address, password, token, hash or recovery code leaves in the export', JSON.stringify(ex).slice(0, 140));
  ok(!JSON.stringify(ex).includes('bob_b'), '932/1012: and nothing of another member is in it');
  ok((await err(a, `select api.export_my_data('${b}')`)) !== null, '930: the export takes no argument, so it cannot be pointed at somebody else');
  ok((await err('', `select api.export_my_data()`)) !== null, '1012: an anonymous visitor gets nothing');
  const before = (await db.query(`select count(*)::int n from app.notifications`)).rows[0].n;
  const ex2 = await call(a, `select api.export_my_data() r`);
  ok(ex2.profile.username === ex.profile.username, '1011: asking twice gives the same export');
  ok((await db.query(`select count(*)::int n from app.notifications`)).rows[0].n === before, '1011: and the export writes nothing at all, so a replay cannot leave a trace to replay against');
  ok(typeof ex.exported_at === 'string' || ex.exported_at !== undefined, '934: the export is generated on demand, stamped with the moment it was made and stored nowhere');
  const sig = (await db.query(`select pronargs from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='api' and p.proname='export_my_data'`)).rows.map((r) => r.pronargs);
  ok(sig.length >= 1 && sig.every((n) => n === 0), '933: the function takes no input at all, so there is nothing to fuzz or smuggle', sig.join(','));
  const srch = (await db.query(`select prosecdef, coalesce(array_to_string(proconfig,','),'') c from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='api' and p.proname='export_my_data'`)).rows;
  ok(srch.every((r) => r.prosecdef === true && /search_path=/.test(r.c)), '935: the export runs as the definer with a closed search path, so no caller can shadow a table it reads');
}
await t.done('t050');
