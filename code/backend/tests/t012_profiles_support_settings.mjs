// Slice 9 (migration 014): the public profile shows only what the member allows and only numbers that already
// exist; the support page shows nothing the owner has not set and stays closed until he opens it; the settings
// panel is one audited owner-only path; and the streak has a single implementation.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '004_mistakes_list', '005_freeze_paidonly',
  '006_manual_payments', '008_admin_plans', '012_moderation', '013_certificates', '014_profiles_support_settings']);
ok(true, 'migrations run twice (idempotent)');
const [owner, staff, member, quiet] = await addUsers(db, 4);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.roles(user_id,role) values('${staff}','moderator')`);
await db.query(`insert into app.profiles(id,username,display_name,country,governorate,hide_location,completed) values
  ('${owner}','luxa_owner','صاحب الموقع','EG','Cairo',false,true),
  ('${staff}','team_one','عضو الفريق','EG','Giza',false,true),
  ('${member}','learner_x','متعلم','EG','Alexandria',false,true),
  ('${quiet}','hidden_one','مخفي','EG','Aswan',true,true)`);
// a level and two activities, so certificates and level exist for the profile
const levels = (await db.query('select unnest(app.levels()) l')).rows.map((r) => r.l);
let ord = 0;
for (const lv of levels) {
  for (const [k, unit] of [['a', 'Unit 1'], ['b', 'Unit 2']]) {
    const id = `${lv}-${k}`.toLowerCase();
    await db.query(`insert into app.learn_content(item_id,ctype,level,ord,payload) values('${id}','vocabulary','${lv}',1,'{"word":"${id}","ar":"معنى"}')`);
    await db.query(`insert into app.learn_path(activity_id,level,unit,path_order) values('${id}','${lv}','${unit}',${++ord})`);
  }
}
// member has a three-day streak, some words and answers
await db.query(`insert into app.daily_activity(user_id,day,lessons) values
  ('${member}',(now() at time zone 'Africa/Cairo')::date - 2,2),
  ('${member}',(now() at time zone 'Africa/Cairo')::date - 1,1),
  ('${member}',(now() at time zone 'Africa/Cairo')::date,3)`);
await db.query(`insert into app.word_mastery(user_id,item_id,streak) values
  ('${member}','${levels[0].toLowerCase()}-a',4),('${member}','${levels[0].toLowerCase()}-b',2)`);
await db.query(`insert into app.skill_points(user_id,skill,correct,total) values('${member}','vocabulary',7,10)`);

const profile = (who, who2, aal) => as(who, who2, () => db.query(`select api.public_profile('${aal}') r`)).then((x) => x.rows[0].r);
const pub = (u) => profile('', '', u);

// ---- public profile
const anonMember = await pub('learner_x');
ok(anonMember.found === true, 'a visitor can read a completed profile');
ok(anonMember.display_name === 'متعلم' && anonMember.username === 'learner_x', 'the profile carries the name and username');
ok(anonMember.role === 'member' && anonMember.official === false, 'a plain member gets no badge');
ok(anonMember.counters.streak === 3, 'the streak is computed from the days that exist');
ok(anonMember.counters.words === 1, 'only words at mastery 3 or more count');
ok(anonMember.counters.lessons === 6 && anonMember.counters.answers === 10 && anonMember.counters.correct === 7, 'lesson and answer counters come from the learning tables');
ok((await pub('nobody_here')).found === false, 'an unknown username returns nothing, not an error');
ok((await pub('')).found === false, 'an empty username is refused quietly');
const injected = await as('', '', () => db.query("select api.public_profile($$x' or 1=1 --$$) r")).then((x) => x.rows[0].r);
ok(injected.found === false, 'a quoted string is not a profile lookup');
const hidden = await pub('hidden_one');
ok(hidden.found === true && hidden.location_hidden === true, 'a member who hid location is still a profile');
ok(hidden.country === null && hidden.governorate === null, 'hide_location removes the country and governorate');
ok(anonMember.country === 'EG' && anonMember.governorate === 'Alexandria', 'a member who did not hide shows his country and governorate');
ok((await pub('luxa_owner')).role === 'owner' && (await pub('luxa_owner')).official === true, 'the owner row carries the founder badge');
ok((await pub('team_one')).role === 'staff', 'a moderator carries the team badge');
ok((await pub('luxa_owner')).bio === '', 'the owner bio is empty until he writes one');
await as(owner, 'aal2', () => db.query(`select api.admin_set_site_text('founder_bio','أونر LUXA')`));
ok((await pub('luxa_owner')).bio === 'أونر LUXA', 'the owner bio comes from settings');
ok((await pub('learner_x')).bio === '', 'nobody else gets the founder bio');

// ---- support page is closed and empty until the owner opens it
const cfg0 = await as('', '', () => db.query('select api.support_config() r')).then((x) => x.rows[0].r);
ok(cfg0.enabled === false, 'the support page is closed by default');
ok(Array.isArray(cfg0.amounts) && cfg0.amounts.length === 0, 'no amount is shown before the owner sets one');
ok(cfg0.ad_free_days === 0 && cfg0.free_min === 0 && cfg0.free_max === 0, 'no number is seeded for support');
const intent = (uid, aal, amount, period) => as(uid, aal, () => db.query(`select api.support_intent(${amount}, '${period}') r`)).then((x) => x.rows[0].r);
ok((await thr(() => intent(member, 'aal1', 50, 'once'))) !== null, 'a support intent is refused while the page is closed');
ok((await thr(() => as('', '', () => db.query(`select api.support_intent(50,'once')`)))) !== null, 'a signed-out visitor cannot create a support intent');

// the owner sets the numbers and opens the page
await as(owner, 'aal2', () => db.query(`select api.admin_set_site_number('support_amount_low', 50)`));
await as(owner, 'aal2', () => db.query(`select api.admin_set_site_number('support_amount_high', 200)`));
await as(owner, 'aal2', () => db.query(`select api.admin_set_site_number('support_amount_mid', 100)`));
await as(owner, 'aal2', () => db.query(`select api.admin_set_site_number('ad_free_days', 30)`));
const cfg1 = await as('', '', () => db.query('select api.support_config() r')).then((x) => x.rows[0].r);
ok(cfg1.enabled === false && cfg1.amounts.length === 3, 'the amounts appear only once set, and the page is still closed');
ok(JSON.stringify(cfg1.amounts) === '[50,100,200]', 'the amounts come out in order');
ok(cfg1.ad_free_days === 30, 'the ad-free period is the number the owner set');
await as(owner, 'aal2', () => db.query(`select api.admin_set_site_text('support_enabled','1')`));
ok((await as('', '', () => db.query('select api.support_config() r'))).rows[0].r.enabled === true, 'the owner can open the page');
const s1 = await intent(member, 'aal1', 100, 'once');
ok(s1.status === 'pending' && s1.amount === 100 && /^SP-/.test(s1.ref), 'a member can record a thanks at one of the set amounts');
ok((await thr(() => intent(member, 'aal1', 75, 'once'))) !== null, 'an amount the owner never set is refused');
ok((await thr(() => intent(member, 'aal1', 100, 'week'))) !== null, 'an invented period is refused');
ok((await thr(() => intent(member, 'aal1', 100, 'month'))) !== null, 'monthly is refused while the switch says one-time');
await as(owner, 'aal2', () => db.query(`select api.admin_set_site_text('support_period','both')`));
ok((await intent(member, 'aal1', 100, 'month')).period === 'month', 'monthly works once the owner allows both');
await as(owner, 'aal2', () => db.query(`select api.admin_set_site_text('support_enabled','0')`));
ok((await thr(() => intent(member, 'aal1', 50, 'once'))) !== null, 'closing the page stops new intents immediately');

// ---- the settings panel is owner only, audited, and checked
const settings = (uid, aal) => as(uid, aal, () => db.query('select api.admin_site_settings() r')).then((x) => x.rows[0].r);
ok((await thr(() => settings(member, 'aal1'))) !== null, 'a plain member cannot read the settings panel');
ok((await thr(() => settings(staff, 'aal2'))) !== null, 'staff cannot read the settings panel');
ok((await thr(() => settings(owner, 'aal1'))) !== null, 'the owner needs a second factor');
const s = await settings(owner, 'aal2');
ok(s.texts.site_title === 'LUXA', 'the panel shows the site title');
ok(s.switches.pay_enabled === false && s.switches.bot_enabled === false, 'the existing switches are read, not assumed');
ok(s.switches.registration_open === true, 'registration starts open');
ok(s.numbers.support_amount_mid === 100 && s.numbers.ad_free_days === 30, 'the panel shows the numbers the owner set');
ok(Array.isArray(s.audit) && s.audit.some((a) => a.key === 'support_enabled'), 'every write leaves an audit line');
ok((await thr(() => as(owner, 'aal2', () => db.query(`select api.admin_set_site_text('pay_wallet_number','01000000000')`)))) !== null, 'the panel cannot write a payment key');
ok((await thr(() => as(owner, 'aal2', () => db.query(`select api.admin_set_site_text('support_enabled','yes')`)))) !== null, 'a switch must be 0 or 1');
ok((await thr(() => as(owner, 'aal2', () => db.query(`select api.admin_set_site_text('site_title', repeat('a', 501))`)))) !== null, 'a text setting is length-checked');
ok((await thr(() => as(owner, 'aal2', () => db.query(`select api.admin_set_site_number('ad_free_days', 4000)`)))) !== null, 'the ad-free period is bounded');
ok((await thr(() => as(owner, 'aal2', () => db.query(`select api.admin_set_site_number('support_amount_low', -5)`)))) !== null, 'a negative amount is refused');
ok((await thr(() => as(owner, 'aal2', () => db.query(`select api.admin_set_site_number('daily_goal', 99)`)))) !== null, 'the panel cannot rewrite an unrelated number');
await as(owner, 'aal2', () => db.query(`select api.admin_set_site_text('site_title','LUXA')`));
ok((await settings(owner, 'aal2')).audit.length >= 5, 'the change log keeps growing');

// ---- one streak implementation: the dashboard still behaves
const today = await as(member, 'aal1', () => db.query('select api.learn_today() r')).then((x) => x.rows[0].r);
ok(today.streak === 3 && today.done === 3, 'the dashboard streak still counts the same days');
ok(today.freeze_used_this_week === false, 'no freeze is used while every day has a lesson');
await db.query(`delete from app.daily_activity where user_id='${member}' and day=(now() at time zone 'Africa/Cairo')::date - 1`);
const after = await as(member, 'aal1', () => db.query('select api.learn_today() r')).then((x) => x.rows[0].r);
ok(after.streak === 3, 'a missed day is covered by the week freeze once');
ok(after.freeze_used_this_week === true, 'the dashboard records the freeze it used');
const profileAfter = await pub('learner_x');
ok(profileAfter.counters.streak === 3, 'the public profile counts the same streak without writing anything');
const freezeRows = (await db.query(`select count(*)::int c from app.streak_freeze_use where user_id='${member}'`)).rows[0].c;
await pub('learner_x');
const freezeRows2 = (await db.query(`select count(*)::int c from app.streak_freeze_use where user_id='${member}'`)).rows[0].c;
ok(freezeRows === freezeRows2, 'a profile read never consumes a freeze');

process.exit(t.done());
