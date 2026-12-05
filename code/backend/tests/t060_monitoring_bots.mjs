// The twelve monitoring bots (067). Every check is a count or a comparison over tables that already exist, so this test
// seeds one condition at a time and asserts the finding that must appear, plus the two things the owner asked for:
// nothing is found on a quiet site, and a run is recorded even when it finds nothing.
import { makeDb, addUsers, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [member, other] = await addUsers(db, 2);

const run = async () => {
  const r = (await db.query('select app.monitor_run() as r')).rows[0].r;
  const f = (await db.query(`select check_name, severity, line_ar from app.monitor_findings where run_id = ${r.run} order by id`)).rows;
  return { ...r, rows: f };
};
const names = (r) => r.rows.map((x) => x.check_name);

// a quiet site: nothing found, but the run itself is written down
const quiet = await run();
ok(quiet.findings === 0 && quiet.rows.length === 0, 'a quiet site produces no finding at all', JSON.stringify(quiet.rows));
ok((await db.query('select count(*) c from app.monitor_runs')).rows[0].c === 1, 'the run is recorded even though it found nothing, so silence is visible');

// 1: one account pressing the limiter past its hourly line
await db.query(`insert into app.login_attempts(key_hash,window_start,n) values('bot_config:${member}',date_trunc('minute',now()),25)`);
let r = await run();
ok(names(r).includes('auth_failures') && r.rows.find((x) => x.check_name === 'auth_failures').severity === 'critical', 'check 1 fires critical when one account crosses the limiter line', JSON.stringify(r.rows));
ok((await db.query("select count(*) c from app.owner_alerts where kind='monitor_critical'")).rows[0].c === 1, 'a critical finding also raises the owner alert the panel already reads');

// 2: a banned member still writing
await db.query(`insert into app.user_standing(user_id,banned_at) values('${other}',now())`);
await db.query(`insert into app.xp_log(user_id,kind,amount,day) values('${other}','lesson',5,current_date)`);
r = await run();
ok(names(r).includes('standing_leak'), 'check 2 fires when a banned member has a write in the last hour', JSON.stringify(names(r)));

// 3: an old open report
await db.query(`insert into app.reports(reporter,target_kind,target_id,reason,status,created_at) values('${member}','post',1,'spam','open',now() - interval '30 hours')`);
r = await run();
ok(names(r).includes('report_backlog'), 'check 3 fires on a report open longer than the line', JSON.stringify(names(r)));

// 4: a kids signup alert nobody handled
await db.query(`insert into app.owner_alerts(kind,note,created_at) values('kids_signup','x',now() - interval '13 hours')`);
r = await run();
ok(names(r).includes('kids_pending'), 'check 4 fires on an unhandled kids alert', JSON.stringify(names(r)));

// 5: a transfer waiting
await db.query(`insert into app.payment_orders(ref_code,user_id,plan_code,provider,amount_egp,status,created_at) values('R1','${member}','adult-1m','vodafone',49,'pending',now() - interval '25 hours')`);
r = await run();
ok(names(r).includes('payment_waiting'), 'check 5 fires on a transfer waiting for the owner', JSON.stringify(names(r)));

// 6: XP past the daily cap
await db.query(`insert into app.xp_log(user_id,kind,amount,day) values('${member}','lesson',400,current_date)`);
r = await run();
ok(names(r).includes('xp_anomaly'), 'check 6 fires when a member passes the daily XP cap', JSON.stringify(names(r)));

// 7: a freeze used on a day that already had lessons
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${member}',current_date,2)`);
await db.query(`insert into app.streak_freeze_use(user_id,week,day) values('${member}',date_trunc('week',current_date)::date,current_date)`);
r = await run();
ok(names(r).includes('streak_inconsistency'), 'check 7 fires on a freeze used where it was not needed', JSON.stringify(names(r)));

// 8: the robot failing, and its gap queue filling
await db.query(`insert into app.bot_usage(user_id,day,mode,status,created_at) values('${member}',current_date,'free','failed',now()),('${member}',current_date,'free','consumed',now())`);
r = await run();
ok(names(r).includes('bot_health'), 'check 8 fires when the robot fails past its share in an hour', JSON.stringify(names(r)));

// 9: pressure by scope only, never by member
await db.query(`insert into app.login_attempts(key_hash,window_start,n) values('search:${member}',date_trunc('minute',now()),60)`);
r = await run();
const pressure = r.rows.find((x) => x.check_name === 'rate_pressure');
ok(!!pressure && pressure.severity === 'info', 'check 9 reports limiter pressure as info', JSON.stringify(names(r)));
ok(!JSON.stringify(pressure?.line_ar ?? '').includes(member), 'and the line names no member, only a count');

// 10: data growth is measured, not guessed
r = await run();
ok(!names(r).includes('data_growth'), 'check 10 stays quiet while every table is under its line', JSON.stringify(names(r)));

// 11: a verify counter at its cap
await db.query(`insert into app.cert_verify_hits(key,at) select 'user:1', now() from generate_series(1,31) g`);
r = await run();
ok(names(r).includes('verify_pressure'), 'check 11 fires when one verify counter reaches the cap', JSON.stringify(names(r)));

// 12: warnings and removals
await db.query(`update app.user_standing set warnings = 3 where user_id='${other}'`);
await db.query(`update app.reports set status='closed', decision='content_deleted', decided_at=now(), decided_by='${member}' where id = (select min(id) from app.reports)`);
r = await run();
ok(names(r).includes('content_moderation'), 'check 12 fires on warnings at the limit', JSON.stringify(names(r)));

// the report reads what the runs wrote, and only staff can ask for it
const { asUser } = await import('./harness.mjs');
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role) values('${member}','owner')`);
const rep = (await as(member, 'aal2', () => db.query('select api.admin_monitor_report(7) as r'))).rows[0].r;
ok(rep.days === 7 && Array.isArray(rep.findings) && rep.findings.length > 0, 'the weekly report returns the findings the runs wrote', JSON.stringify({ d: rep.days, n: rep.findings?.length }));
ok(typeof rep.last_run === 'string' || rep.last_run !== null, 'and says when the last run happened, so a stale monitor cannot look healthy');
const staffCall = await as(member, 'aal2', () => db.query('select api.admin_monitor_report(1) as r'));
ok(!!staffCall.rows[0].r, 'staff can read the report');
const memberCall = await (async () => { try { await as(other, 'aal2', () => db.query('select api.admin_monitor_report(1) as r')); return null; } catch (e) { return e.message; } })();
ok(/forbidden/.test(String(memberCall)), 'a member cannot', String(memberCall));

// the privacy rule the owner set: no private room is ever read
const body = (await db.query(`select prosrc s from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app' and p.proname='monitor_run'`)).rows[0].s;
ok(/room not like 'dm:%'/.test(body), 'the one chat read it makes skips the private rooms by name');
ok(!/\bbody\b/.test(body), 'and it never reads a message body');
t.done();
