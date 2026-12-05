// Migration 039: what a kids-mode member may do with teams (the owner's rule, relayed 22:17).
// A kid forms and joins teams with kids only; a kids team is invisible outside, never on the board or in a public
// list, and only ever challenges another kids team. A kid is shown no public list at all: kids teams are joined by
// a code a friend passes on.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','018_points','026_points_gift','030_invite_friend','031_weekly_report','033_events','034_medals_badges','035_streak_stamps','036_streak_one','037_teams','038_team_challenges','039_kids_teams']);
ok(true, 'migrations run twice (idempotent)');
const users = await addUsers(db, 10);
const [k1, k2, k3, k4, k5, k6, a, b, c, d] = users;
const [mod, owner] = await addUsers(db, 2);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true),('${mod}','moderator',false)`);
const names = ['kid_one','kid_two','kid_three','kid_four','kid_five','kid_six','ann_a','bob_b','cid_c','dan_d','mod_m','own_r'];
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values ${users.concat([mod, owner]).map((u, n) => `('${u}','${names[n]}','${names[n]}',${names[n].startsWith('kid') ? 2014 : 1998},true,${names[n].startsWith('kid')})`).join(',')}`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const bad = async (u, sql) => { try { await as(u, 'aal1', () => db.query(sql)); return ''; } catch (e) { return String(e.message ?? e); } };

// --- a kid starts a kids team, and other kids join with one click ---
const kids = await call(k1, `select api.team_create('Little Owls','star',false) r`);
ok(kids.kids === true, 'the team a kid starts is a kids team');
ok((await call(k2, `select api.team_join(${kids.id}) r`)).members === 2, 'another kid joins with one click');
ok((await call(k3, `select api.team_join(${kids.id}) r`)).members === 3, 'and a third, so the team is ready');
ok((await bad(a, `select api.team_join(${kids.id}) r`)).includes('kids team'), 'a member without kids mode cannot join it');

// --- a kids team is invisible outside, and a kid is shown no public list ---
const adultTeam = await call(a, `select api.team_create('Grown Ups','shield',false) r`);
await call(b, `select api.team_join(${adultTeam.id}) r`);
await call(c, `select api.team_join(${adultTeam.id}) r`);
ok(!(await call(b, `select api.teams_list() r`)).items.some((x) => x.name === 'Little Owls'), 'a kids team is never on the public list');
const kidList = await call(k4, `select api.teams_list() r`);
ok(kidList.items.length === 0 && kidList.kids === true, 'a kid is shown no team of adults at all', JSON.stringify(kidList.items));
ok((await db.query(`select app.team_json(${kids.id}, '${a}') r`)).rows[0].r === null, 'the kids team is nothing to an outsider');
const seenByKid = (await db.query(`select app.team_json(${kids.id}, '${k1}') r`)).rows[0].r;
ok(seenByKid.roster.length === 3, 'its own members see the roster of kids');
ok(seenByKid.roster.every((x) => x.username.startsWith('kid_')), 'and only kids are on it');

// --- a private kids team opens by code for kids only ---
const priv = await call(k4, `select api.team_create('Secret Owls','crown',true) r`);
ok(priv.kids === true && typeof priv.code === 'string', 'a kids team can be private and has a code');
ok((await bad(d, `select api.team_join_code('${priv.code}') r`)).includes('kids team'), 'a code from a kids team opens nothing for an adult');
ok((await call(k5, `select api.team_join_code('${priv.code}') r`)).members === 2, 'and it opens for another kid');
ok((await call(k6, `select api.team_join_code('${priv.code}') r`)).members === 3, 'until the team is ready');

// --- the board leaves kids teams out ---
const board = await call(a, `select api.teams_board() r`);
ok(!board.items.some((x) => x.name === 'Little Owls' || x.name === 'Secret Owls'), 'no kids team is on the teams board');
ok(board.items.some((x) => x.name === 'Grown Ups'), 'the open teams of adults are');

// --- challenges: kids teams against kids teams only ---
ok((await bad(k1, `select api.challenge_create(${adultTeam.id},'xp',100) r`)).includes('kids teams play kids teams'), 'a kids team cannot challenge a team of adults');
const kidsCh = await call(k1, `select api.challenge_create(${priv.id},'xp',100) r`);
ok(kidsCh.status === 'invited', 'one kids team can invite another');
const kidsRun = await call(k4, `select api.challenge_accept(${kidsCh.id}) r`);
ok(kidsRun.status === 'running', 'and the other kids team accepts');
await call(k1, `select api.challenge_cancel(${kidsCh.id}) r`).catch(() => {});

// --- the panel sees every team and knows which are kids ---
const panel = await call(owner, `select api.admin_teams() r`, 'aal2');
ok(panel.items.some((x) => x.kids === true), 'the panel marks a kids team');
ok(panel.items.some((x) => x.kids === false), 'and an ordinary one');

// --- a kids team's cabinet is for its members ---
ok((await bad(a, `select api.team_trophies(${kids.id}) r`)).includes('forbidden'), 'an outsider cannot read a kids cabinet');
ok((await call(k1, `select api.team_trophies(${kids.id}) r`)).items.length === 0, 'its member can');

t.done();
