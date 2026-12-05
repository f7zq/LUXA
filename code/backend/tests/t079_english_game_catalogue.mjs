import { makeDb, addUsers, asUser, checker } from './harness.mjs';

const t = checker();
const files = (await import('node:fs')).readdirSync(new URL('../migrations/', import.meta.url))
  .filter((file) => file.endsWith('.sql') && file !== '006b_storage_receipts.sql')
  .sort().map((file) => file.replace('.sql', ''));
const db = await makeDb(files);
const [member] = await addUsers(db, 1);
const as = asUser(db);
const result = await as(member, 'aal1', () => db.query(`select api.game_list() as result`));
const items = result.rows[0].result.items;
const ids = items.map((game) => game.id);

t.ok('the arcade exposes ten distinct solo learning games', items.length === 10 && new Set(ids).size === 10);
t.ok('the former arithmetic game is now a vocabulary sprint', items.some((game) => game.id === 'math_sprint' && game.title_en === 'Vocabulary sprint'));
t.ok('the former number-pattern game is now sentence building', items.some((game) => game.id === 'pattern' && game.title_en === 'Sentence builder'));
t.ok('definition matching is present in the catalogue', items.some((game) => game.id === 'definition_match'));
t.ok('listening practice is present in the catalogue', items.some((game) => game.id === 'listen_pick'));
t.ok('all ten games are available to a new learner at the free tier', items.every((game) => game.free && !game.locked));

process.exit(t.done('t079'));
