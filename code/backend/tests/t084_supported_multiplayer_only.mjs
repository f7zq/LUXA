import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker();
const files = (await import('node:fs')).readdirSync(new URL('../migrations/', import.meta.url))
  .filter((file) => file.endsWith('.sql') && file !== '006b_storage_receipts.sql')
  .sort().map((file) => file.replace('.sql', ''));
const db = await makeDb(files);
const [host, guest] = await addUsers(db, 2);
const as = asUser(db);
const soloRoom = await as(host, 'aal1', () => thr(() => db.query(`select api.lobby_create('quick_quiz')`)));
t.ok('server refuses a room for a solo-only quiz', soloRoom?.includes('multiplayer engine unavailable'));
const wordRoom = await as(host, 'aal1', () => thr(() => db.query(`select api.lobby_create('word_match')`)));
t.ok('server refuses a room for solo word matching', wordRoom?.includes('multiplayer engine unavailable'));
const created = await as(host, 'aal1', () => db.query(`select api.lobby_create('bus_complete') r`));
const code = created.rows[0].r.code;
t.ok('the implemented Bus Complete engine can still create a room', typeof code === 'string' && code.length === 6);
const joined = await as(guest, 'aal1', () => db.query(`select api.lobby_join('${code}') r`));
t.ok('a second player can join the supported engine', joined.rows[0].r.code === code);
const visible = await as(guest, 'aal1', () => db.query(`select api.lobby_list() r`));
t.ok('the room directory exposes the supported engine', visible.rows[0].r.items.some((x) => x.code === code && x.game === 'bus_complete'));
process.exit(t.done('t084'));
