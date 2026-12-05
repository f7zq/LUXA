// The kids system choice (migration 048): on approval the owner picks the system with games or without games, the
// choice is stored on the account, read from the server, and only the owner can change it later.
import { makeDb, addUsers, asUser, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [k1, k2, adult] = await addUsers(db, 3);
const [owner, mod] = await addUsers(db, 2);
const as = asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`insert into app.roles(user_id,role) values('${mod}','moderator')`);
const attempt = async (uid, aal, sql) => { try { await as(uid, aal, () => db.query(sql)); return null; } catch (e) { return String(e.message ?? e); } };
const call = async (uid, aal, sql) => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;

await call(mod, 'aal1', `select api.complete_profile('gm_mod','مشرف',1990,'EG','Cairo',false,'a1') r`);
await call(k1, 'aal1', `select api.complete_profile('gm_kid1','سارة',2014,'EG','Cairo',false,'a1') r`);
await call(k2, 'aal1', `select api.complete_profile('gm_kid2','يوسف',2013,'EG','Cairo',false,'a1') r`);
await call(adult, 'aal1', `select api.complete_profile('gm_adult','أحمد',1985,'EG','Cairo',false,'a1') r`);

// a fresh kids account: the games switch is on until the owner decides, and the child is locked
const meBefore = await call(k1, 'aal1', `select api.me() r`);
ok(meBefore.kids_games === true && meBefore.locked === true, 'a new kids account starts with games on and locked', JSON.stringify(meBefore));
const list = await call(owner, 'aal2', `select api.admin_kids_signups() r`);
const a1 = list.find((x) => x.username === 'gm_kid1');
const a2 = list.find((x) => x.username === 'gm_kid2');

// only the owner approves, and only with a kids package
ok((await attempt(mod, 'aal2', `select api.admin_kids_approve(${a1.id},'u18-50-1m',false) r`)) === 'forbidden', 'only the owner approves a system');
ok((await attempt(owner, 'aal2', `select api.admin_kids_approve(${a1.id},'adult-1m',false) r`)) === 'unknown plan', 'still only a kids package');
ok((await attempt(adult, 'aal1', `select api.admin_kids_approve(${a1.id},'u18-50-1m',false) r`)) === 'forbidden', 'a member cannot approve');

// the system without games
const noGames = await call(owner, 'aal2', `select api.admin_kids_approve(${a1.id},'u18-50-1m',false) r`);
ok(noGames.games === false && noGames.locked === false, 'approval records the system without games and lifts the lock', JSON.stringify(noGames));
const meNo = await call(k1, 'aal1', `select api.me() r`);
ok(meNo.kids_games === false && meNo.locked === false, 'the child reads the chosen system from the server', JSON.stringify(meNo));
ok((await db.query(`select app.kids_games_allowed('${k1}') v`)).rows[0].v === false, 'the game surfaces are told no games for this child');

// the system with games, and an adult account is never restricted
const withGames = await call(owner, 'aal2', `select api.admin_kids_approve(${a2.id},'u18-50-2m',true) r`);
ok(withGames.games === true && withGames.plan === 'u18-50-2m', 'approval records the system with games', JSON.stringify(withGames));
ok((await db.query(`select app.kids_games_allowed('${k2}') v`)).rows[0].v === true, 'games are open for that child');
ok((await db.query(`select app.kids_games_allowed('${adult}') v`)).rows[0].v === true, 'an adult account is never limited by this switch');

// the owner can change the system later; nobody else can, and an adult account is refused
ok((await attempt(owner, 'aal1', `select api.admin_kids_set_games('${k2}', false) r`)) === 'second factor required', 'changing the system needs the second factor');
ok((await attempt(mod, 'aal2', `select api.admin_kids_set_games('${k2}', false) r`)) === 'forbidden', 'a moderator cannot change the system');
ok((await attempt(owner, 'aal2', `select api.admin_kids_set_games('${adult}', false) r`)) === 'not a kids account', 'the switch is for kids accounts only');
const changed = await call(owner, 'aal2', `select api.admin_kids_set_games('${k2}', false) r`);
ok(changed.games === false && (await call(k2, 'aal1', `select api.me() r`)).kids_games === false, 'the change lands on the account');
ok((await db.query(`select app.kids_games_allowed('${k2}') v`)).rows[0].v === false, 'and the game surfaces see the new choice');

// both decisions and the later change are in the audit trail
const audits = (await db.query(`select reason from app.mod_actions where target_user in ('${k1}','${k2}') order by id`)).rows.map((r) => r.reason);
ok(audits.length === 3 && audits[0].includes('without games') && audits[1].includes('with games') && audits[2].includes('without games'),
  'every system decision is written in the audit trail', JSON.stringify(audits));
t.done('t043');
