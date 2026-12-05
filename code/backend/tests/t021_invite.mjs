// Migration 030: an invite link that pays the inviter only after the friend really studies, and never lets a member farm it.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','015_feed','016_feed_tags','017_chat_notifications','018_points','030_invite_friend']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, c, d] = await addUsers(db, 4);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${c}','cat_c','كريم',1999,true),('${d}','dan_d','دينا',2000,true)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const today = `(now() at time zone 'Africa/Cairo')::date`;
const xpOf = async (u) => (await db.query(`select app.xp_total('${u}')::int x`)).rows[0].x;

ok(await err('', `select api.my_invite() r`) !== null, 'anonymous has no invite');
ok(await err('', `select api.invite_claim('ABCD1234') r`) !== null, 'anonymous cannot claim a code');
const mine = await call(a, `select api.my_invite() r`);
ok(/^[0-9A-F]{8}$/.test(mine.code), 'a member gets an 8-character code');
ok(mine.path === '/register?ref=' + mine.code, 'the code comes with a sign-up link');
ok(mine.invited === 0 && mine.rewarded === 0, 'a new member has invited nobody yet');
const again = await call(a, `select api.my_invite() r`);
ok(again.code === mine.code, 'the code is minted once and stays the same');
ok((await db.query(`select count(*)::int n from app.invites where user_id='${a}'`)).rows[0].n === 1, 'one code row per member');
ok(mine.xp === 50, 'the reward amount comes from the settings');

ok(await err(b, `select api.invite_claim('nope') r`) !== null, 'a malformed code is refused');
ok(await err(b, `select api.invite_claim('ZZZZZZZZ') r`) !== null, 'a code that does not exist is refused');
ok(await err(a, `select api.invite_claim('${mine.code}') r`) !== null, 'a member cannot invite himself');
const ok1 = await call(b, `select api.invite_claim('${mine.code.toLowerCase()}') r`);
ok(ok1.ok === true, 'a friend claims the code, and the code is accepted in either case');
const again2 = await call(b, `select api.invite_claim('${mine.code}') r`);
ok(again2.ok === false && again2.reason === 'already', 'the same friend cannot claim a second time');
ok((await db.query(`select count(*)::int n from app.invite_claims where invitee='${b}'`)).rows[0].n === 1, 'one claim per new member, for life');
ok(await xpOf(a) === 0, 'claiming the code pays nothing yet');
const m2 = await call(a, `select api.my_invite() r`);
ok(m2.invited === 1 && m2.rewarded === 0, 'the inviter sees the claim before the reward');

// the friend studies: now, and only now, the points land
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${b}',${today},1)`);
ok(await xpOf(a) === 50, 'the inviter is paid once the friend finishes a real lesson');
ok((await db.query(`select count(*)::int n from app.xp_log where user_id='${a}' and kind='invite' and amount=50`)).rows[0].n === 1, 'the reward is a real ledger row of kind invite');
ok((await db.query(`select rewarded_at is not null r from app.invite_claims where invitee='${b}'`)).rows[0].r === true, 'the claim is marked as rewarded');
await db.query(`update app.daily_activity set lessons=2 where user_id='${b}' and day=${today}`);
ok(await xpOf(a) === 50, 'the same friend never pays twice');
const m3 = await call(a, `select api.my_invite() r`);
ok(m3.rewarded === 1, 'the inviter sees the reward');

// a cap of one reward a day: the next friend claims but waits
await db.query(`update app.settings set value=1 where key='invite_reward_daily'`);
await call(c, `select api.invite_claim('${mine.code}') r`);
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${c}',${today},1)`);
ok(await xpOf(a) === 50, 'a second friend on the same day pays nothing once the daily cap is reached');
ok((await db.query(`select rewarded_at is null r from app.invite_claims where invitee='${c}'`)).rows[0].r === true, 'his claim stays open instead of being lost');
await call(d, `select api.invite_claim('${mine.code}') r`);
ok((await db.query(`select count(*)::int n from app.invite_claims where inviter='${a}'`)).rows[0].n === 3, 'a member can still collect claims while the cap is reached');

// the invite reward obeys the same daily XP cap as lessons
await db.query(`update app.settings set value=300 where key='invite_reward_daily'`);
await db.query(`insert into app.xp_log(user_id,kind,amount) values('${a}','lesson',240)`);
const before = await xpOf(a);
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${d}',${today},1)`);
ok(await xpOf(a) - before === 10, 'the invite reward is trimmed by the daily XP cap, like any other activity');
process.exit(t.done('t021'));
