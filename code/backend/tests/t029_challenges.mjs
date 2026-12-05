// Migration 038: a team against a team for forty-eight hours, and the teams board.
// The invitation, the clock, the score and the winner are all decided in the database from the work the members
// already did; a team plays one challenge at a time and a finished challenge is never rewritten.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','018_points','026_points_gift','030_invite_friend','031_weekly_report','033_events','034_medals_badges','035_streak_stamps','036_streak_one','037_teams','038_team_challenges','039_kids_teams']);
ok(true, 'migrations run twice (idempotent)');
const users = await addUsers(db, 8);
const [a, b, c, d, e, f, g, kid] = users;
const [mod, owner] = await addUsers(db, 2);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true),('${mod}','moderator',false)`);
const names = ['ann_a','bob_b','cid_c','dan_d','eve_e','fay_f','gus_g','kid_k','mod_m','own_r'];
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values ${users.concat([mod, owner]).map((u, n) => `('${u}','${names[n]}','${names[n]}',1998,true,${names[n] === 'kid_k'})`).join(',')}`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const errText = async (u, sql) => { try { await as(u, 'aal1', () => db.query(sql)); return ''; } catch (e) { return String(e.message ?? e); } };
const bad = (u, sql) => errText(u, sql);

// two ready teams of three
const teamA = await call(a, `select api.team_create('Alpha Team','shield',false) r`);
await call(b, `select api.team_join(${teamA.id}) r`);
await call(c, `select api.team_join(${teamA.id}) r`);
const teamB = await call(d, `select api.team_create('Bravo Team','lion',false) r`);
await call(e, `select api.team_join(${teamB.id}) r`);
await call(f, `select api.team_join(${teamB.id}) r`);
const readyA = await call(a, `select api.teams_list() r`);
ok(readyA.mine.ready === true, 'team A is ready at three members');
ok((await call(d, `select api.teams_list() r`)).mine.ready === true, 'team B is ready at three members');

// --- nobody anonymous ---
ok((await bad('', `select api.challenges_mine() r`)).length > 0, 'anonymous cannot read challenges');
ok((await bad('', `select api.teams_board() r`)).length > 0, 'anonymous cannot read the teams board');

// --- who may invite ---
ok((await bad(b, `select api.challenge_create(${teamB.id},'xp',100) r`)).includes('forbidden'), 'a member who is not captain cannot invite');
ok((await bad(a, `select api.challenge_create(${teamA.id},'xp',100) r`)).includes('bad team'), 'a team cannot challenge itself');
ok((await bad(a, `select api.challenge_create(${teamB.id},'words',100) r`)).includes('bad metric'), 'an unknown measure is refused');
ok((await bad(a, `select api.challenge_create(${teamB.id},'xp',0) r`)).includes('bad goal'), 'a zero goal is refused');
const ch = await call(a, `select api.challenge_create(${teamB.id},'xp',300) r`);
ok(ch.status === 'invited' && ch.goal === 300 && ch.metric === 'xp', 'the invitation waits for the other captain');
ok(ch.can_accept === false, 'the inviting captain cannot accept his own invitation');
ok((await bad(a, `select api.challenge_create(${teamB.id},'xp',300) r`)).includes('you have a live challenge'), 'a team with a live challenge cannot start another');
ok((await bad(d, `select api.challenge_create(${teamA.id},'xp',300) r`)).includes('live challenge'), 'nor can the other team be pulled into two');
// a team of two is not ready
const small = await call(g, `select api.team_create('Solo Crew','star',false) r`);
ok((await bad(g, `select api.challenge_create(${teamA.id},'xp',100) r`)).includes('team not ready'), 'a team under three members cannot invite');
ok((await bad(a, `select api.challenge_create(${small.id},'xp',100) r`)).includes('other team not ready'), 'and cannot be invited');

// --- accepting ---
ok((await bad(a, `select api.challenge_accept(${ch.id}) r`)).includes('forbidden'), 'the inviting captain cannot accept');
ok((await bad(e, `select api.challenge_accept(${ch.id}) r`)).includes('forbidden'), 'a member who is not captain cannot accept');
const running = await call(d, `select api.challenge_accept(${ch.id}) r`);
ok(running.status === 'running' && running.starts_at && running.ends_at, 'accepting starts the clock');
const hours = (new Date(running.ends_at) - new Date(running.starts_at)) / 3600000;
ok(Math.round(hours) === 48, 'the window is forty-eight hours', String(hours));
ok(running.hours_left === 48 || running.hours_left === 47, 'the page is told how long is left', String(running.hours_left));
ok((await bad(d, `select api.challenge_accept(${ch.id}) r`)).includes('not open'), 'it cannot be accepted twice');

ok((await bad(a, `select api.challenge_finish(${ch.id}) r`)).includes('still running'), 'a challenge cannot be closed before its time');

// --- the score comes from the work, never from the browser ---
const inside = `now()`;
await db.query(`insert into app.xp_log(user_id,kind,amount,at) values
  ('${a}','lesson',100,${inside}),('${b}','lesson',100,${inside}),('${c}','lesson',100,${inside})`);
await db.query(`insert into app.xp_log(user_id,kind,amount,at) values('${d}','lesson',120,${inside}),('${e}','lesson',120,${inside})`);
// a few milliseconds so the rows just written are strictly older than the read's now(): a row stamped at the same
// clock tick as the read is excluded by `x.at < least(now(), ends_at)` and the score would read 0
await new Promise((r) => setTimeout(r, 50));
const live = await call(a, `select api.challenges_mine() r`);
ok(live.live.score_a === 300 && live.live.score_b === 240, 'each side is scored from what its members did', JSON.stringify([live.live.score_a, live.live.score_b]));
ok(live.live.status === 'running' && live.team.id === teamA.id, 'the live challenge and my team are on the page');
// a kids-mode member in the team never adds to the score
await db.query(`insert into app.team_members(team_id,user_id,role) values(${teamB.id},'${kid}','member')`);
await db.query(`insert into app.xp_log(user_id,kind,amount,at) values('${kid}','lesson',500,${inside})`);
const withKid = await call(d, `select api.challenges_mine() r`);
ok(withKid.live.score_b === 240, 'a kids-mode member adds nothing to a team score', String(withKid.live.score_b));

// --- the clock decides ---
// the clock is moved back so the challenge is already over, and the work stays inside that window
await db.query(`update app.xp_log set at = now() - interval '48 hours' where user_id in ('${a}','${b}','${c}','${d}','${e}')`);
await db.query(`update app.team_challenges set starts_at = now() - interval '49 hours', ends_at = now() - interval '1 hour' where id = ${ch.id}`);
const done = await call(a, `select api.challenge_finish(${ch.id}) r`);
ok(done.status === 'finished', 'the finished challenge is written');
ok(done.score_a === 300 && done.score_b === 240, 'the final scores are the work inside the window');
ok(done.winner === teamA.id, 'the higher score wins');
const again = await call(a, `select api.challenge_finish(${ch.id}) r`);
ok(again.score_a === 300 && again.winner === teamA.id, 'asking again changes nothing');
// the work that came after the window is not counted
await db.query(`insert into app.xp_log(user_id,kind,amount,at) values('${d}','lesson',900,now())`);
const after = await call(d, `select api.challenge_finish(${ch.id}) r`);
ok(after.score_b === 240, 'points earned after the window never change a finished result');

// --- a finished challenge frees both teams, and a draw has no winner ---
const ch2 = await call(a, `select api.challenge_create(${teamB.id},'lessons',10) r`);
ok(ch2.status === 'invited', 'a team can invite again once its challenge is finished');
await call(d, `select api.challenge_accept(${ch2.id}) r`);
await db.query(`update app.team_challenges set starts_at = now() - interval '49 hours', ends_at = now() - interval '1 hour' where id = ${ch2.id}`);
const draw = await call(a, `select api.challenge_finish(${ch2.id}) r`);
ok(draw.status === 'finished' && draw.winner === null, 'an equal result has no winner', JSON.stringify([draw.score_a, draw.score_b]));

// --- declining and cancelling ---
const ch3 = await call(a, `select api.challenge_create(${teamB.id},'units',5) r`);
ok((await bad(a, `select api.challenge_decline(${ch3.id}) r`)).includes('forbidden'), 'the inviting team cannot decline');
ok((await bad(d, `select api.challenge_cancel(${ch3.id}) r`)).includes('forbidden'), 'the invited team cannot cancel');
const declined = await call(d, `select api.challenge_decline(${ch3.id}) r`);
ok(declined.status === 'declined', 'the invited captain declines');
const ch4 = await call(a, `select api.challenge_create(${teamB.id},'units',5) r`);
const canceled = await call(a, `select api.challenge_cancel(${ch4.id}) r`);
ok(canceled.status === 'canceled', 'the inviting captain cancels');
ok((await call(d, `select api.challenges_mine() r`)).live === null, 'a declined or canceled challenge is not live');

// --- the archive ---
const mine = await call(a, `select api.challenges_mine() r`);
ok(mine.items.length >= 3, 'the archive keeps the finished and the closed ones');
ok(mine.items.some((x) => x.status === 'finished'), 'a finished challenge stays in the archive');

// --- the cabinet ---
const cab = await call(a, `select api.team_trophies(${teamA.id}) r`);
ok(cab.items.length === 1, 'the winner has one trophy', String(cab.items.length));
ok(cab.items[0].against.id === teamB.id && cab.items[0].metric === 'xp', 'the trophy remembers who it was against and on what');
ok((await call(d, `select api.team_trophies(${teamB.id}) r`)).items.length === 0, 'the losing side has none');

// --- the teams board ---
const board = await call(a, `select api.teams_board() r`);
ok(board.mine === teamA.id, 'the board marks my team');
ok(board.items.length >= 3, 'every open team is on the board');
ok(board.items.every((x, i, arr) => i === 0 || arr[i - 1].week_xp >= x.week_xp), 'the board is ordered by this week points', JSON.stringify(board.items.map((x) => [x.name, x.week_xp])));
ok(board.items[0].week_xp === Math.max(...board.items.map((x) => x.week_xp)), 'the leader has the highest week total');
const rowA = board.items.find((x) => x.id === teamA.id);
ok(rowA.trophies === 1, 'the board shows the trophies a team won');
ok(rowA.all_xp >= rowA.week_xp, 'the all-time total is at least the week');

t.done();
