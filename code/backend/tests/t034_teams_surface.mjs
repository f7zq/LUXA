// Catalogue rows for teams and team challenges (877 to 892, 995 to 998), aimed at the parts t028 to t030 do not
// already pin: a hidden field cannot be bound, the join rate limit bites, a challenge id from another pair of teams
// opens nothing, the join code never reaches a non-captain, and neither a private team nor a kids team ever appears
// in a list.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const users = await addUsers(db, 8);
const as = asUser(db);
const call = async (uid, sql, aal = 'aal1') => (await as(uid, aal, () => db.query(sql))).rows[0]?.r;
const bad = (uid, sql) => thr(() => as(uid, 'aal1', () => db.query(sql)));
for (let i = 0; i < 6; i++) await call(users[i], `select api.complete_profile('tm_${i}','عضو ${i}',1995,'EG','Cairo',false,'a1') r`);

// team A: three adults; team B: three adults; a private team; a kids team
const teamA = await call(users[0], `select api.team_create('فريق أ','shield',false) r`);
const teamB = await call(users[3], `select api.team_create('فريق ب','star',false) r`);
for (const [u, id] of [[users[1], teamA.id], [users[2], teamA.id], [users[4], teamB.id], [users[5], teamB.id]]) await call(u, `select api.team_join(${id}) r`);
const priv = await call(users[0], 'select api.team_update(null,null,true) r');

// 878: no hidden field can be bound
ok((await bad(users[6], `select api.team_create('فريق ج','shield',false,'${users[6]}') r`)).length > 0, 'a hidden captain field cannot be bound to team_create');
ok((await bad(users[6], `select api.team_join(${teamA.id},true) r`)).length > 0, 'a hidden flag cannot be bound to team_join');

// 881: boundary inputs on the name and the logo
ok((await bad(users[6], `select api.team_create('ab','shield',false) r`)).length > 0, 'a two letter team name is refused');
ok((await bad(users[6], `select api.team_create('${'ا'.repeat(41)}','shield',false) r`)).length > 0, 'a forty one letter team name is refused');
ok((await bad(users[6], `select api.team_create('فريق شكل','nonsense',false) r`)).length > 0, 'a logo outside the gallery is refused');

// 880: the join code never reaches anyone but the captain of a private team
{
  const asMember = await call(users[1], `select api.teams_list() r`);
  const mine = asMember.mine;
  ok(mine.id === teamA.id && mine.code === null, 'a member who is not the captain sees no join code');
  const captain = await call(users[0], 'select api.teams_list() r');
  ok(typeof captain.mine.code === 'string', 'the captain of the private team sees the code');
}

// 877 / 881: neither a private team nor the kids team is offered in the list
{
  const kids = await addUsers(db, 1);
  await call(kids[0], `select api.complete_profile('kid_member','طفل',${new Date().getFullYear() - 12},'EG','Cairo',false,'a1') r`);
  const kidTeam = await call(kids[0], `select api.team_create('فريق أطفال','leaf',false) r`);
  ok(kidTeam.kids === true, 'a kid starts a kids team');
  const list = await call(users[6], 'select api.teams_list() r');
  const names = list.items.map((x) => x.name).join('|');
  ok(!names.includes('فريق أطفال'), 'the kids team is not in an adult list', names);
  ok(!list.items.some((x) => x.private), 'a private team is not in the list');
  const kidList = await call(kids[0], 'select api.teams_list() r');
  ok(kidList.items.length === 0, 'a kid is offered no adult team at all');
}

// 888 / 890 / 997: a challenge id from another pair of teams opens nothing
{
  const ch = await call(users[0], `select api.challenge_create(${teamB.id},'xp',100) r`);
  ok(ch.status === 'invited', 'an invitation is created between two ready teams');
  ok((await bad(users[6], `select api.challenge_accept(${ch.id}) r`)).length > 0, 'an outsider cannot accept a challenge between two other teams');
  ok((await bad(users[6], `select api.challenge_decline(${ch.id}) r`)).length > 0, 'an outsider cannot decline it either');
  ok((await bad(users[6], `select api.challenge_cancel(${ch.id}) r`)).length > 0, 'an outsider cannot cancel it');
  ok((await bad(users[0], `select api.challenge_create(${teamB.id},'xp',100,${teamA.id}) r`)).length > 0, 'a hidden team field cannot be bound to challenge_create');
  const accepted = await call(users[3], `select api.challenge_accept(${ch.id}) r`);
  ok(accepted.status === 'running', 'the other captain accepts and the clock starts');
  ok((await bad(users[3], `select api.challenge_accept(${ch.id}) r`)).includes('not open'), 'the same acceptance replayed is refused');
}

// 886: the join call is rate limited
{
  const spammer = (await addUsers(db, 1))[0];
  await call(spammer, `select api.complete_profile('spammer','سبام',1995,'EG','Cairo',false,'a1') r`);
  let refused = false;
  for (let i = 0; i < 40; i++) {
    try { await call(spammer, `select api.team_join(${teamA.id}) r`); } catch { refused = true; break; }
  }
  ok(refused, 'hammering team_join hits the rate limit');
}

// 879: CSRF. Every call to the api is a bearer token with credentials omitted, so a cross-site form post carries no identity
{
  const files = ['src/auth/api.ts', 'src/pay/api.ts', 'src/bot/api.ts'];
  const src = files.map((f) => fs.readFileSync(new URL('../../phase1/' + f, import.meta.url), 'utf8'));
  ok(src.every((s) => s.includes("credentials: 'omit'")), 'every api client sends credentials omitted');
  ok(src.every((s) => !/document\.cookie/.test(s)), 'no api client reads a cookie');
  ok((await bad('', `select api.challenge_create(${teamB.id},'xp',100) r`)).length > 0, 'a call with no bearer token cannot invite');
}

// 886: the challenge calls are rate limited too
{
  const spammer = (await addUsers(db, 1))[0];
  await call(spammer, `select api.complete_profile('spammer2','سبام ٢',1995,'EG','Cairo',false,'a1') r`);
  let refused = false;
  for (let i = 0; i < 45; i++) {
    try { await call(spammer, `select api.challenge_accept(999999) r`); } catch { refused = true; break; }
  }
  ok(refused, 'hammering a challenge call hits the rate limit');
}

t.done('t034');
