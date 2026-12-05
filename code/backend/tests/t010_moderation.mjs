// Moderation core (migration 012): reports inbox, warn/suspend/unban, the two-approval permanent ban,
// staff-only access, staff cannot act on the owner or each other, and a suspended account is refused at the shared guard.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '004_mistakes_list', '005_freeze_paidonly', '006_manual_payments', '008_admin_plans', '012_moderation']);
ok(true, 'migrations run twice (idempotent)');
const [member, reporter, mod2, plain] = await addUsers(db, 4);
const [owner] = await addUsers(db, 1);
const [mod] = await addUsers(db, 1);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.roles(user_id,role) values('${mod}','moderator'),('${mod2}','moderator')`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${member}','member_one','عضو',1998,true),('${reporter}','reporter_one','مبلّغ',1999,true),
  ('${mod}','mod_one','مريم',1990,true),('${mod2}','mod_two','كريم',1991,true),
  ('${owner}','owner_root','المالك',1985,true),('${plain}','plain_user','عادي',2000,true)`);

const reports = (uid, aal, st = 'open') => as(uid, aal, () => db.query(`select api.admin_reports('${st}') r`)).then((x) => x.rows[0].r);
const decide = (uid, aal, id, action, reason = 'r', days = null) =>
  as(uid, aal, () => db.query(`select api.admin_report_decide(${id},'${action}','${reason}',${days === null ? 'null' : days}) r`)).then((x) => x.rows[0].r);
const moderate = (uid, aal, target, action, reason = 'r', days = null) =>
  as(uid, aal, () => db.query(`select api.admin_user_moderate('${target}','${action}','${reason}',${days === null ? 'null' : days}) r`)).then((x) => x.rows[0].r);
const standing = async (uid) => (await as(uid, 'aal1', () => db.query(`select api.my_standing() r`))).rows[0].r;

// --- access
ok((await as('', '', () => thr(() => db.query(`select api.admin_reports('open')`)))) !== null, 'anonymous callers are refused');
ok((await reports(plain, 'aal1').then(() => false, () => true)), 'a plain member cannot open the inbox');
ok((await reports(mod, 'aal1').then(() => false, () => true)), 'staff need the second factor');
ok(Array.isArray((await reports(owner, 'aal2')).items), 'the owner sees the inbox');

// --- seed two reports as if members had filed them
await db.query(`insert into app.reports(reporter,target_kind,target_id,target_user,reason,note)
  values('${reporter}','user','${member}','${member}','abuse','ألفاظ مسيئة'),
        ('${reporter}','post','p-1','${member}','spam','رابط متكرر')`);
let inbox = await reports(owner, 'aal2');
ok(inbox.counts.open === 2 && inbox.items.length === 2, 'both open reports are listed');
ok(inbox.items[0].reporter === 'مبلّغ' && inbox.items[0].target_user === 'member_one', 'the reporter and the reported member are named');
ok(inbox.items[0].target_standing.warnings === 0, 'the reported member starts with no warnings');

// --- a decision closes the report and writes the action
const first = inbox.items[0].id;
ok((await decide(mod, 'aal1', first, 'warn').then(() => false, () => true)), 'a decision needs the second factor');
ok((await decide(mod, 'aal2', 999999, 'warn').then(() => false, () => true)), 'an unknown report is refused');
ok((await decide(mod, 'aal2', first, 'ban').then(() => false, () => true)), 'a permanent ban cannot be slipped in through a report');
ok((await decide(mod, 'aal2', first, 'explode').then(() => false, () => true)), 'an invented action is refused');
const warned = await decide(mod, 'aal2', first, 'warn', 'تحذير أول');
ok(warned.decision === 'warned' && warned.standing.warnings === 1, 'a warning is recorded and counted');
ok((await decide(mod, 'aal2', first, 'warn').then(() => false, () => true)), 'a closed report cannot be decided twice');
inbox = await reports(owner, 'aal2');
ok(inbox.counts.open === 1 && inbox.counts.closed === 1, 'the counters follow the decisions');

// --- suspension, and the shared guard
const suspended = await moderate(mod, 'aal2', member, 'suspend', 'إيقاف مؤقت', 3);
ok(suspended.standing.suspended === true, 'a suspension puts the member on hold');
const probe = (uid) => as(uid, 'aal1', () => thr(() => db.query(`select api.payment_config()`)));
ok((await probe(member)) === 'account suspended', 'a suspended member is refused at the shared guard');
const myStanding = await standing(member);
ok(myStanding.suspended === true && myStanding.banned === false, 'the member can read why, without being able to act');
ok((await moderate(mod, 'aal2', member, 'suspend', 'x', 0).then(() => false, () => true)), 'a suspension without a real number of days is refused');

// --- who staff may act on
ok((await moderate(mod, 'aal2', owner, 'warn').then(() => false, () => true)), 'staff cannot act on the owner');
ok((await moderate(mod, 'aal2', mod2, 'warn').then(() => false, () => true)), 'a moderator cannot act on another staff member');
const ownerOnStaff = await as(owner, 'aal2', () => thr(() => db.query(`select api.admin_user_moderate('${mod2}','warn','x',null)`)));
ok(ownerOnStaff === null, 'the owner can act on a staff member', ownerOnStaff);
ok((await moderate(mod, 'aal2', mod, 'warn').then(() => false, () => true)), 'nobody can act on themselves');

// --- permanent ban needs two different staff members
const one = await moderate(mod, 'aal2', member, 'ban', 'مخالفة متكررة');
ok(one.state === 'awaiting_second_approval' && one.approvals === 1, 'one approval does not ban anybody');
ok(one.standing.banned === false, 'the member is still not banned after one approval');
const again = await moderate(mod, 'aal2', member, 'ban', 'مخالفة متكررة');
ok(again.state === 'awaiting_second_approval' && again.approvals === 1, 'the same staff member cannot sign twice');
const two = await moderate(mod2, 'aal2', member, 'ban', 'موافقة ثانية');
ok(two.state === 'banned' && two.standing.banned === true && two.standing.ban_kind === 'permanent', 'the second approval bans');
ok((await probe(member)) === 'account banned', 'a banned member is refused at the shared guard');
const bannedList = (await as(owner, 'aal2', () => db.query(`select api.admin_banned() r`))).rows[0].r;
ok(bannedList.length === 1 && bannedList[0].username === 'member_one', 'the banned list shows the member');

// --- the log and the undo
const log = (await as(owner, 'aal2', () => db.query(`select api.admin_action_log('${member}',50) r`))).rows[0].r;
ok(log.some((a) => a.action === 'warn') && log.some((a) => a.action === 'suspend') && log.some((a) => a.action === 'ban'), 'every decision is in the log');
ok(log[0].actor === 'كريم' || log[0].actor === 'مريم', 'the log names who did it');
const undone = await moderate(owner, 'aal2', member, 'unban', 'خطأ في التقدير');
ok(undone.standing.banned === false && undone.standing.suspended === false, 'an unban clears both the ban and the suspension');
ok((await probe(member)) === null, 'the member can act again after the unban');
const bannedAfter = (await as(owner, 'aal2', () => db.query(`select api.admin_banned() r`))).rows[0].r;
ok(bannedAfter.length === 0, 'the banned list is empty again');

// --- member search never returns an email
const found = (await as(owner, 'aal2', () => db.query(`select api.admin_user_lookup('member') r`))).rows[0].r;
ok(found.length === 1 && found[0].username === 'member_one', 'search finds the member by username');
ok(JSON.stringify(found).includes('@x.test') === false, 'search never returns an email address');
ok((await as(owner, 'aal2', () => thr(() => db.query(`select api.admin_user_lookup('m')`)))) !== null, 'a one-letter search is refused');
t.done();
