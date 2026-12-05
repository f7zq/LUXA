// Catalogue rows for the owner panel (893, 894, 895, 999, 1000), the reports inbox (896, 897, 898, 1001, 1002) and
// alerts/announcements (899, 900, 901, 1003, 1004). The sweep is generated from the migrations themselves: every
// api.admin_* function is called by an anonymous caller, by a plain member and by a moderator without the second
// factor, and each must refuse. Every function whose body checks the owner role alone is called by a moderator with
// the second factor, and must refuse. Then the owner's own replies are read for secrets, and the audit trail is
// checked: an action leaves a row, and no api function can delete one.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const dir = new URL('../migrations/', import.meta.url);
const all = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const users = await addUsers(db, 4);
const [member, reporter, mod, admin] = users;
const [owner] = await addUsers(db, 1);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.roles(user_id,role) values('${mod}','moderator'),('${admin}','admin')`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${member}','staff_member','عضو',1998,true),('${reporter}','staff_reporter','مبلّغ',1999,true),
  ('${mod}','staff_mod','مريم',1990,true),('${admin}','staff_admin','سامي',1988,true),('${owner}','staff_owner','المالك',1985,true)`);
const attempt = async (uid, aal, sql) => { try { await as(uid, aal, () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, aal, sql) => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;
const deny = (m) => m !== null && /forbidden|second factor|permission denied/i.test(m);

// ---------- the surface, read from the migrations ----------
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const body = new Map();
for (const f of files) {
  const src = fs.readFileSync(new URL(f, dir), 'utf8');
  const re = /create or replace function (api\.admin_[a-z_]+)\(([^)]*)\)[\s\S]*?\$\$;/g;
  let m;
  while ((m = re.exec(src))) body.set(m[1].replace('api.', ''), { args: m[2], body: m[0] });
}
ok(body.size >= 40, 'every staff function is found in the migrations', String(body.size));

// one benign call per function: a real id or a dummy value, never a destructive one where a read will do
const args = {
  admin_report_decide: `1,'dismiss','x',null`,
  admin_reports: `'open'`,
  admin_user_lookup: `'st'`,
  admin_user_moderate: `'${member}','warn','x',null`,
  admin_action_log: `null,10`,
  admin_grant_role: `'${reporter}','moderator'`,
  admin_block_device: `'0123456789abcdef0123'`,
  admin_set_setting: `'daily_xp_cap',300`,
  admin_set_setting_text: `'site_name','LUXA'`,
  admin_set_site_text: `'about_ar','نص'`,
  admin_set_site_number: `'price_basic',99`,
  admin_payment_orders: ``,
  admin_receipt_open: `'00000000-0000-0000-0000-000000000001'`,
  admin_payment_confirm: `'00000000-0000-0000-0000-000000000001'`,
  admin_payment_reject: `'00000000-0000-0000-0000-000000000001','x'`,
  admin_payment_events: `'00000000-0000-0000-0000-000000000001'`,
  admin_plan_set: `'basic',99,true`,
  admin_bot_provider_set: `'gemini','m',1,true`,
  admin_bot_answers: `null`,
  admin_bot_answer_approve: `'q','a'`,
  admin_bot_answer_delete: `'q'`,
  admin_bot_gap_draft: `'00000000-0000-0000-0000-000000000001','x'`,
  admin_bot_gap_approve: `'00000000-0000-0000-0000-000000000001','a'`,
  admin_bot_gap_delete: `'00000000-0000-0000-0000-000000000001'`,
  admin_bot_usage: `14`,
  admin_alert_handle: `1`,
  admin_xp_boost: `2`,
  admin_points_state: `'${member}'`,
  admin_gift_points: `'${member}',10,'x'`,
  admin_revoke_points: `'${member}',5,'x'`,
  admin_event_save: `null,'double_xp','t','b','xp',10,5,1,now(),now()+interval '1 day',true`,
  admin_event_finish: `1`,
  admin_medals_close: `current_date`,
  admin_queue_weekly: `null`,
  admin_streak_bonus: `10,20,30`,
  admin_gift_badge: `'${member}','early'`,
  admin_revoke_badge: `'${member}','early'`,
  admin_team_close: `1`,
  admin_teams: ``,
  admin_find_user: `'staff'`,
  admin_payment_manual: `'${member}','u18-50-1m','x','x'`,
  admin_kids_approve: `1,'u18-50-1m',true`,
  admin_kids_cancel: `1`,
  admin_kids_set_games: `'${member}',false`,
  admin_restore_account: `'${member}'`,
  admin_purge_account: `'${member}'`,
  admin_pay_config: ``,
  admin_closures: ``,
  admin_set_site_text: `'contact_phone','01000000000'`,
  admin_site_settings: ``,
};
const noArgs = new Set([...body.keys()].filter((n) => !args[n] && body.get(n).args.trim() === ''));
for (const n of noArgs) args[n] = '';
// functions added after this table was written: a dummy value per parameter type, since every one of them must refuse before it reads its arguments
const dummy = (t) => /\[\]/.test(t) ? `'{}'` : /uuid/.test(t) ? `'${member}'` : /bool/.test(t) ? 'false' : /timestamp/.test(t) ? 'now()' : /date/.test(t) ? 'current_date' : /int|numeric/.test(t) ? '1' : /jsonb/.test(t) ? `'{}'::jsonb` : `'x'`;
for (const [n, d] of body) {
  if (args[n] !== undefined) continue;
  const parts = d.args.split(',').map((x) => x.replace(/\s+default\s.*$/i, '').trim()).filter(Boolean);
  args[n] = parts.map((x) => dummy(x.split(/\s+/).slice(1).join(' ') || x)).join(',');
}
const missing = [...body.keys()].filter((n) => args[n] === undefined);
ok(missing.length === 0, 'every staff function has a benign call written for it: ' + missing.join(', '));

let swept = 0, leaks = [];
for (const [name, a] of Object.entries(args)) {
  if (!body.has(name)) continue;
  swept++;
  const sql = `select api.${name}(${a}) r`;
  const anon = await attempt('', '', sql);
  if (!deny(anon)) leaks.push(`${name} anon: ${anon}`);
  const plain = await attempt(member, 'aal1', sql);
  if (!deny(plain)) leaks.push(`${name} member: ${plain}`);
  const mod1 = await attempt(mod, 'aal1', sql);
  if (!deny(mod1)) leaks.push(`${name} moderator without the second factor: ${mod1}`);
}
ok(leaks.length === 0, `every one of the ${swept} staff functions refuses an anonymous caller, a plain member and staff without the second factor`, leaks.join(' | '));

// ---------- horizontal: a moderator may not do what only the owner may do ----------
const ownerOnly = [...body.entries()].filter(([, v]) => v.body.includes("is_role('owner')") && !v.body.includes("is_role('admin')")).map(([k]) => k);
ok(ownerOnly.length >= 8, 'the owner-only functions are found from their own bodies', String(ownerOnly.length));
const raised = [];
for (const name of ownerOnly) {
  const m = await attempt(mod, 'aal2', `select api.${name}(${args[name]}) r`);
  if (!deny(m)) raised.push(`${name}: ${m}`);
}
ok(raised.length === 0, `a moderator with the second factor is refused by all ${ownerOnly.length} owner-only functions`, raised.join(' | '));
const adminRaised = [];
for (const name of ownerOnly) {
  const m = await attempt(admin, 'aal2', `select api.${name}(${args[name]}) r`);
  if (!deny(m)) adminRaised.push(`${name}: ${m}`);
}
ok(adminRaised.length === 0, 'and so is a plain admin', adminRaised.join(' | '));

// ---------- the owner is served, and the reply carries no secret ----------
const look = await call(owner, 'aal2', `select api.admin_user_lookup('staff') r`);
ok(Array.isArray(look) && look.length >= 3, 'the owner finds members by name');
const lookText = JSON.stringify(look);
ok(!/@/.test(lookText), 'the lookup reply carries no email address', lookText.slice(0, 120));
ok(!/password|token|secret|hash|recovery/i.test(lookText), 'and no password, token, secret, hash or recovery code');
const settings = await call(owner, 'aal2', `select api.admin_site_settings() r`);
const setText = JSON.stringify(settings);
ok(settings !== null && setText.length > 2, 'the owner reads the site settings');
ok(!/brevo|smtp|api_key|secret|password|token|service_role/i.test(setText), 'the settings reply carries no mail key, api key or service key', setText.slice(0, 200));
const plans = await call(owner, 'aal2', `select api.admin_plans() r`);
ok(plans !== null, 'the owner reads the plans');

// ---------- the audit trail: an action leaves a row, and nobody can delete it ----------
const before = (await db.query(`select count(*)::int n from app.mod_actions`)).rows[0].n;
await call(owner, 'aal2', `select api.admin_gift_points('${member}', 10, 'هدية') r`);
const after = (await db.query(`select count(*)::int n from app.mod_actions`)).rows[0].n;
ok(after === before + 1, 'a staff action writes one audit row', `${before} -> ${after}`);
const row = (await db.query(`select actor, target_user, action from app.mod_actions order by id desc limit 1`)).rows[0];
ok(row.actor === owner && row.target_user === member, 'the row names the actor and the target', JSON.stringify(row));
const deleters = [...body.entries()].filter(([, v]) => /delete\s+from\s+app\.(mod_actions|admin_action_log|reports)/i.test(v.body)).map(([k]) => k);
ok(deleters.length === 0, 'no staff function deletes an audit row', deleters.join(','));
const rls = (await db.query(`select relrowsecurity from pg_class where oid = 'app.mod_actions'::regclass`)).rows[0];
ok(rls?.relrowsecurity === true, 'the audit table has row level security on');
ok((await attempt(mod, 'aal2', `select api.admin_user_moderate('${owner}','warn','x',null) r`)) !== null, 'a moderator cannot warn the owner');
ok((await attempt(mod, 'aal2', `select api.admin_user_moderate('${admin}','warn','x',null) r`)) !== null, 'nor another staff member');

// ---------- replay: a handled alert stays handled, and a decision closes once ----------
await db.query(`insert into app.reports(reporter,target_kind,target_id,target_user,reason,note) values('${reporter}','user','${member}','${member}','abuse','x')`);
const rep = (await db.query(`select id from app.reports order by id desc limit 1`)).rows[0].id;
ok((await call(mod, 'aal2', `select api.admin_report_decide(${rep},'dismiss','x',null) r`)) !== null, 'the first decision closes the report');
ok((await attempt(mod, 'aal2', `select api.admin_report_decide(${rep},'dismiss','x',null) r`)) !== null, 'the same decision replayed is refused');
const alerts = await call(owner, 'aal2', `select api.admin_alerts() r`);
ok(alerts !== null, 'the owner reads the alert box');
const alertText = JSON.stringify(alerts);
ok(!/@/.test(alertText) && !/password|token|secret|hash/i.test(alertText), 'the alert box carries no email or secret', alertText.slice(0, 160));
await db.query(`insert into app.owner_alerts(kind,user_id,note) values('chat_language','${member}','note')`);
const alertId = (await db.query(`select id from app.owner_alerts order by id desc limit 1`)).rows[0].id;
await call(owner, 'aal2', `select api.admin_alert_handle(${alertId}) r`);
await call(owner, 'aal2', `select api.admin_alert_handle(${alertId}) r`);
const handled = (await db.query(`select count(*)::int n from app.owner_alerts where id = ${alertId} and handled_at is not null`)).rows[0].n;
ok(handled === 1, 'handling the same alert twice leaves one handled alert, not two');
const audited = (await db.query(`select actor, action from app.mod_actions where target_user = '${member}' and action = 'alert_handled'`)).rows;
ok(audited.length === 1 && audited[0].actor === owner, 'handling an owner alert writes one audit row naming who cleared it (migration 041)', JSON.stringify(audited));

t.done('t035');
