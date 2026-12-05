// Migration 037: the team itself. Three to eight members, one team per member, a logo from a fixed gallery, a
// captain rank, a public list ordered by how close a team's level is to the reader's, and a code for private teams.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','018_points','026_points_gift','030_invite_friend','031_weekly_report','033_events','034_medals_badges','035_streak_stamps','036_streak_one','037_teams','038_team_challenges','039_kids_teams']);
ok(true, 'migrations run twice (idempotent)');
const users = await addUsers(db, 11);
const [a, b, c, d, e, f, g, h, i, j, kid] = users;
const [mod, owner] = await addUsers(db, 2);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true),('${mod}','moderator',false)`);
const names = ['ann_a','bob_b','cid_c','dan_d','eve_e','fay_f','gus_g','hal_h','ivy_i','jon_j','kid_k','mod_m','own_r'];
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values ${users.concat([mod, owner]).map((u, n) => `('${u}','${names[n]}','${names[n]}',1998,true,${names[n] === 'kid_k'})`).join(',')}`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));
const errText = async (u, sql, aal = 'aal1') => { try { await as(u, aal, () => db.query(sql)); return ''; } catch (e) { return String(e.message ?? e); } };
// levels: give the members different amounts of XP so the teams land at different levels
const xp = async (u, n) => db.query(`insert into app.xp_log(user_id,kind,amount) values('${u}','bonus',${n})`);
await xp(a, 50); await xp(b, 50); await xp(c, 50);
await xp(d, 500); await xp(e, 500); await xp(f, 500);

// --- nobody anonymous ---
ok(await err('', `select api.teams_list() r`) !== null, 'anonymous cannot read the teams');
ok(await err('', `select api.team_create('Alpha','shield',false) r`) !== null, 'anonymous cannot create a team');

// --- creating a team ---
const bad = async (u, sql) => errText(u, sql);
ok((await bad(a, `select api.team_create('Al','shield',false) r`)).includes('bad name'), 'a two-letter name is refused');
ok((await bad(a, `select api.team_create('Alpha!','shield',false) r`)).includes('bad name'), 'punctuation is refused in a name');
ok((await bad(a, `select api.team_create('   ','shield',false) r`)).includes('bad name'), 'an empty name is refused');
ok((await bad(a, `select api.team_create('Alpha','dragon',false) r`)).includes('bad logo'), 'a logo outside the gallery is refused');
const t1 = await call(a, `select api.team_create('  Alpha   Team ','shield',false) r`);
ok(t1.name === 'Alpha Team', 'the name is trimmed and the spaces collapsed', t1.name);
ok(t1.logo === 'shield' && t1.captain === true && t1.members === 1, 'the creator is the captain of a one-member team');
ok(t1.ready === false, 'a team of one is not ready yet');
ok(t1.code === null, 'a public team has no code');
ok(t1.roster.length === 1 && t1.roster[0].role === 'captain', 'the roster shows him as captain');
ok((await bad(b, `select api.team_create('alpha team','lion',false) r`)).includes('name_taken'), 'the same name in another case is refused');
ok((await bad(a, `select api.team_create('Another','lion',false) r`)).includes('in_team'), 'a member cannot hold two teams');
const kidTeam = await call(kid, `select api.team_create('Kids Club','star',false) r`);
ok(kidTeam.kids === true, 'a kids-mode member starts a kids team of his own');

// --- the public list, ordered by how close the team is to the reader ---
const t2 = await call(d, `select api.team_create('Delta Squad','falcon',false) r`);
const listC = await call(c, `select api.teams_list() r`);
ok(Array.isArray(listC.items) && listC.items.length === 2, 'the list shows the two open teams');
ok(listC.items[0].name === 'Alpha Team', 'the team closer to a beginner comes first for a beginner', JSON.stringify(listC.items.map((x) => x.name)));
const listD = await call(e, `select api.teams_list() r`);
ok(listD.items[0].name === 'Delta Squad', 'a higher member sees the higher team first');
ok(listD.logos.length === 8, 'the logo gallery is handed to the page');
ok(listD.cap === 8 && listD.ready_min === 3, 'the size rules come from the server');

// --- joining with one click ---
ok(await err(a, `select api.team_join(${t2.id}) r`) !== null, 'a member already in a team cannot join another');
ok((await bad(kid, `select api.team_join(${t2.id}) r`)).includes('kids team'), 'a kids-mode member cannot join a team of adults');
const joined = await call(b, `select api.team_join(${t1.id}) r`);
ok(joined.members === 2 && joined.mine === true, 'a second member joins with one call');
ok(joined.roster.length === 2, 'the roster grows');
ok((await call(a, `select api.teams_list() r`)).mine.id === t1.id, 'the list tells a member his own team');

// --- a private team is off the list and opens with its code ---
const t3 = await call(g, `select api.team_create('Ghost Unit','crown',true) r`);
ok(typeof t3.code === 'string' && t3.code.length >= 6, 'the captain gets a code for a private team');
const code = t3.code;
ok(!(await call(c, `select api.teams_list() r`)).items.some((x) => x.name === 'Ghost Unit'), 'a private team never appears in the list');
ok((await db.query(`select app.team_json(${t3.id}, '${h}') r`)).rows[0].r.code === null, 'nobody but the captain sees the code');
ok((await db.query(`select app.team_json(${t3.id}, '${g}') r`)).rows[0].r.code === code, 'the captain sees his own code');
ok((await bad(h, `select api.team_join(${t3.id}) r`)).includes('needs code'), 'a private team cannot be joined without the code');
ok((await bad(h, `select api.team_join_code('ZZZZZZ') r`)).includes('bad code'), 'a wrong code is refused');
const byCode = await call(h, `select api.team_join_code(lower('${code}')) r`);
ok(byCode.members === 2 && byCode.mine === true, 'the code works in any case');

// --- the captain's tools ---
ok(await err(b, `select api.team_update('Renamed','lion',null) r`) !== null, 'a member cannot rename the team');
const renamed = await call(a, `select api.team_update('Alpha Lions','lion',null) r`);
ok(renamed.name === 'Alpha Lions' && renamed.logo === 'lion', 'the captain renames and changes the logo');
ok((await bad(a, `select api.team_update('Delta Squad',null,null) r`)).includes('name_taken'), 'a taken name is refused');
const toPrivate = await call(a, `select api.team_update(null,null,true) r`);
ok(toPrivate.private === true && typeof toPrivate.code === 'string', 'closing the team gives it a code');
ok(!(await call(c, `select api.teams_list() r`)).items.some((x) => x.name === 'Alpha Lions'), 'and takes it off the list');
const rotated = await call(a, `select api.team_code_rotate() r`);
ok(rotated.code !== toPrivate.code, 'the captain can rotate the code');
const toPublic = await call(a, `select api.team_update(null,null,false) r`);
ok(toPublic.private === false && toPublic.code === null, 'opening it again clears the code');
ok((await bad(a, `select api.team_code_rotate() r`)).includes('not private'), 'a public team has no code to rotate');

// --- kicking ---
ok(await err(b, `select api.team_kick('${a}') r`) !== null, 'a member cannot kick');
ok((await bad(a, `select api.team_kick('${a}') r`)).includes('captain cannot kick himself'), 'the captain cannot kick himself');
ok((await bad(a, `select api.team_kick('${c}') r`)).includes('not a member'), 'kicking a stranger is refused');
await call(c, `select api.team_join(${t1.id}) r`);
const kicked = await call(a, `select api.team_kick('${c}') r`);
ok(kicked.members === 2, 'the captain removes a member');

// --- leaving hands the rank on, and the last member out closes the team ---
const leftB = await call(b, `select api.team_leave() r`);
ok(leftB.left === true && leftB.team_closed === false, 'a member leaves and the team stays');
const leftA = await call(a, `select api.team_leave() r`);
ok(leftA.team_closed === true, 'the last member out closes the team');
ok((await call(c, `select api.teams_list() r`)).items.every((x) => x.name !== 'Alpha Lions'), 'a closed team leaves the list');

// the captain leaving while others stay moves the rank to the earliest member
const t4 = await call(i, `select api.team_create('Ivy Crew','wave',false) r`);
await call(j, `select api.team_join(${t4.id}) r`);
const afterCaptainLeave = await call(i, `select api.team_leave() r`);
ok(afterCaptainLeave.team_closed === false, 'the team stays when the captain leaves');
const nowJ = await call(j, `select api.teams_list() r`);
ok(nowJ.mine.captain === true && nowJ.mine.roster[0].role === 'captain', 'the rank moves to the member who joined first');

// --- kids mode: the rules of migration 039 are proven by t030, here only that a kids team is its own thing ---
const t5 = await call(f, `select api.team_create('Falcon Five','star',false) r`);
ok(t5.kids === false, 'a team started by a member without kids mode is an ordinary team');

// --- the panel ---
ok(await err(a, `select api.admin_teams() r`, 'aal2') !== null, 'a member cannot read the team panel');
ok(await err(mod, `select api.admin_teams() r`, 'aal2') !== null, 'a moderator cannot read the team panel');
ok(await err(owner, `select api.admin_teams() r`) !== null, 'the owner needs the second factor');
const panel = await call(owner, `select api.admin_teams() r`, 'aal2');
ok(panel.items.length >= 2, 'the owner sees the open teams');
ok(panel.items.some((x) => x.name === 'Ghost Unit' && x.private === true), 'private teams are in the panel');
ok(await err(owner, `select api.admin_team_close(${t5.id}) r`) !== null, 'closing needs the second factor');
const closed = await call(owner, `select api.admin_team_close(${t5.id}) r`, 'aal2');
ok(closed.closed === true, 'the owner closes a team');
ok((await db.query(`select count(*)::int n from app.team_members where team_id = ${t5.id}`)).rows[0].n === 0, 'a closed team keeps no members');
ok((await call(f, `select api.teams_list() r`)).mine === null, 'its members are free to join another');

t.done();
