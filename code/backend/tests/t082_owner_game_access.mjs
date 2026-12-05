import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker();
const files = (await import('node:fs')).readdirSync(new URL('../migrations/', import.meta.url))
  .filter((file) => file.endsWith('.sql') && file !== '006b_storage_receipts.sql')
  .sort().map((file) => file.replace('.sql', ''));
const db = await makeDb(files);
const [owner, member] = await addUsers(db, 2);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
const as = asUser(db);
const initial = (await as(member, 'aal1', () => db.query(`select api.game_list() r`))).rows[0].r.items;
t.ok('existing catalogue is preserved and games remain free by default', initial.length === 10 && initial.every((g) => g.access_mode === 'free' && !g.locked));
const deniedMember = await as(member, 'aal1', () => thr(() => db.query(`select api.admin_game_access()`)));
t.ok('ordinary members cannot read owner game controls', deniedMember !== null);
const deniedAal = await as(owner, 'aal1', () => thr(() => db.query(`select api.admin_game_access()`)));
t.ok('owner must use second-factor assurance', deniedAal !== null);
const access = await as(owner, 'aal2', () => db.query(`select api.admin_game_access() r`));
t.ok('owner can inspect all game access settings', access.rows[0].r.length === 10);
await as(owner, 'aal2', () => db.query(`select api.admin_game_access_set('word_match','disabled')`));
const after = (await as(member, 'aal1', () => db.query(`select api.game_list() r`))).rows[0].r.items;
const disabled = after.find((g) => g.id === 'word_match');
t.ok('disabled game is marked unavailable in the server catalogue', disabled?.disabled === true && disabled.locked === true);
t.ok('disabled game cannot submit a score through the API', await as(member, 'aal1', () => thr(() => db.query(`select api.game_score('word_match',50,1000)`))) !== null);
await as(owner, 'aal2', () => db.query(`select api.admin_game_access_set_all('premium')`));
const premium = (await as(member, 'aal1', () => db.query(`select api.game_list() r`))).rows[0].r.items;
t.ok('bulk premium setting applies to every game', premium.every((g) => g.access_mode === 'premium' && g.locked));
await as(owner, 'aal2', () => db.query(`select api.admin_game_access_set_all('free')`));
const restored = (await as(member, 'aal1', () => db.query(`select api.game_list() r`))).rows[0].r.items;
t.ok('owner can restore all games to free', restored.every((g) => g.access_mode === 'free' && !g.locked));
process.exit(t.done('t082'));
