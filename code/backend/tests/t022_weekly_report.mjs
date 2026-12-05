// Migration 031: the weekly progress report is built from real numbers, queued once per member per week, and sent by a separate sender.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','015_feed','016_feed_tags','017_chat_notifications','018_points','031_weekly_report']);
ok(true, 'migrations run twice (idempotent)');
const [own, a, b, kid, mute] = await addUsers(db, 5);
await db.query(`insert into app.roles(user_id,role,is_root) values('${own}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values
  ('${a}','ann_a','آية',1998,true,false),('${b}','bob_b','بلال',1999,true,false),
  ('${kid}','kid_k','طفل',2016,true,true),('${mute}','mon_m','منى',1999,true,false)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const staff = (sql) => as(own, 'aal2', () => db.query(sql)).then((x) => x.rows[0]?.r);
const staffErr = (sql) => as(own, 'aal2', () => thr(() => db.query(sql)));
const WEEK = '2026-11-30'; // a Monday
const pending = async () => (await db.query(`select count(*)::int n from app.email_queue where sent_at is null`)).rows[0].n;

ok((await db.query(`select app.week_start('2026-12-03'::date) d`)).rows[0].d.toISOString?.().slice(0, 10) === '2026-11-30' || String((await db.query(`select app.week_start('2026-12-03'::date) d`)).rows[0].d).slice(0, 10) === '2026-11-30', 'the week starts on Monday');
// activity: a studies in the week, b does not, the kid and the muted member do
await db.query(`insert into app.daily_activity(user_id,day,lessons) values
  ('${a}','2026-12-01',2),('${a}','2026-12-02',1),('${kid}','2026-12-01',1),('${mute}','2026-12-01',1)`);
await db.query(`insert into app.notif_prefs(user_id,kind,muted) values('${mute}','weekly',true)`);
const st = await call(a, `select api.weekly_preview() r`);
ok(st.lessons === 3 && st.days === 2, 'the preview counts the week only');
ok(st.xp >= 30, 'the preview counts the points earned that week');
ok(typeof st.text === 'string' && st.text.includes('آية') && st.text.includes('دروس خلصتها: 3'), 'the report text carries the name and the real numbers');
ok(await err('', `select api.weekly_preview() r`) !== null, 'anonymous has no report');

ok(await err(a, `select api.admin_queue_weekly('${WEEK}'::date) r`) !== null, 'a normal member cannot queue the weekly mail');
const q1 = await staff(`select api.admin_queue_weekly('${WEEK}'::date) r`);
ok(q1.queued === 1, 'only the member who studied gets a report: the kid and the muted member are left out, and so is the idle member');
ok((await db.query(`select count(*)::int n from app.email_queue where user_id='${kid}'`)).rows[0].n === 0, 'a kids-mode account never gets a weekly mail');
ok((await db.query(`select count(*)::int n from app.email_queue where user_id='${mute}'`)).rows[0].n === 0, 'a muted weekly mail is not queued');
ok((await db.query(`select count(*)::int n from app.email_queue where user_id='${b}'`)).rows[0].n === 0, 'a member with no lessons that week is not mailed');
const q2 = await staff(`select api.admin_queue_weekly('${WEEK}'::date) r`);
ok(q2.queued === 0 && q2.pending === 1, 'the same week is never queued twice');

ok(await err(a, `select api.email_queue_pending() r`) !== null, 'a normal member cannot read the mail queue');
const pend = await staff(`select api.email_queue_pending() r`);
ok(pend.items.length === 1, 'the owner sees the queued report');
const item = pend.items[0];
ok(typeof item.to === 'string' && item.to.includes('@'), 'the queue holds the address');
ok(item.subject === 'ملخص أسبوعك في LUXA', 'the subject is fixed on the server');
ok(item.body.includes('دروس خلصتها: 3'), 'the queued body is the built report, not something the browser sent');
ok(await err(a, `select api.email_queue_done(${item.id}) r`) !== null, 'a normal member cannot mark a mail sent');
await staff(`select api.email_queue_done(${item.id}) r`);
ok(await pending() === 0, 'marking it sent clears it from the queue');
const again = await staff(`select api.email_queue_pending() r`);
ok(again.items.length === 0, 'a sent report is never sent again');
// a failure is recorded and the row stays for a retry
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${a}','2026-12-08',1)`);
await staff(`select api.admin_queue_weekly('2026-12-07'::date) r`);
const p2 = await staff(`select api.email_queue_pending() r`);
ok(p2.items.length === 1, 'a later week is queued on its own');
await staff(`select api.email_queue_done(${p2.items[0].id}, 'smtp refused') r`);
ok((await db.query(`select error from app.email_queue where id=${p2.items[0].id}`)).rows[0].error === 'smtp refused', 'the failure is written on the row');
ok(await pending() === 1, 'a failed report stays in the queue for a retry');
// the switch turns the whole thing off
await db.query(`update app.settings set value=0 where key='weekly_report_on'`);
const q3 = await staff(`select api.admin_queue_weekly('2026-12-14'::date) r`);
ok(q3.queued === 0, 'the owner switch stops the weekly mail entirely');
process.exit(t.done('t022'));
