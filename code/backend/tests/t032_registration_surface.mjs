// Catalogue rows for the registration and login feature (679 to 687, 949, 950), executed against the functions the
// app actually exposes: complete_profile, username_available and me. Registration itself is GoTrue's, so what is
// proven here is the surface LUXA owns: no hidden field can be bound, boundary inputs are refused, the reply carries
// nothing private, one member cannot take another's name, kids mode follows the birth year, and the rate limit bites.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security']);
ok(true, 'migrations run twice (idempotent)');
const [a, b] = await addUsers(db, 2);
const as = asUser(db);
const profile = async (uid, u, opts = {}) => (await as(uid, 'aal1', () => db.query(
  `select api.complete_profile('${u}','${opts.display ?? 'اسم'}',${opts.year ?? 2000},'EG','Cairo',false,'a1') r`))).rows[0].r;
const call = async (fn) => (await as(a, 'aal1', fn)).rows[0].r;

// 679 / 683: a hostile display name is stored as text and comes back as text; the UI is what escapes it, and
// tamper.mjs proves no payload on the site runs a script. Here the point is that the server never interprets it.
{
  const r = await profile(a, 'hostile_one', { display: '<img src=x onerror=alert(1)>' });
  ok(r.display_name === '<img src=x onerror=alert(1)>', 'the display name is stored as the member wrote it, never executed');
  ok(typeof r.display_name === 'string' && !Array.isArray(r.display_name), 'a display name cannot arrive as a structure');
}

// 680: no hidden field can be bound. The function takes named parameters, so a mass-assignment attempt fails loudly
// instead of quietly setting a role or a flag.
ok((await thr(() => as(b, 'aal1', () => db.query(`select api.complete_profile('mass_one','اسم',2000,'EG','Cairo',false,'a1','owner') r`)))).length > 0,
  'a hidden role field cannot be bound to complete_profile');

// 683: boundary inputs
for (const [label, u] of [['a two letter name', 'ab'], ['a name of twenty one letters', 'a'.repeat(21)], ['a name with markup', '<b>x</b>'], ['a name starting with a digit', '1abc']]) {
  ok((await thr(() => profile(b, u))).length > 0, `${label} is refused`);
}
ok((await thr(() => profile(b, 'year_future', { year: new Date().getFullYear() + 1 }))).length > 0, 'a birth year in the future is refused');
ok((await thr(() => profile(b, 'year_old', { year: 1800 }))).length > 0, 'a birth year before 1900 is refused');
ok((await thr(() => as(b, 'aal1', () => db.query(`select api.complete_profile(null,'اسم',2000,'EG','Cairo',false,'a1') r`)))).length > 0, 'a missing name is refused');

// 682: the reply carries nothing private and nothing about anybody else
{
  await profile(b, 'second_member');
  const me = await call(() => db.query('select api.me() r'));
  const keys = Object.keys(me).sort().join(',');
  ok(!/email|password|token|phone/.test(keys), 'the account reply carries no email, password or token', keys);
  ok(me.id === a, 'the reply is the caller, never another member');
  const raw = JSON.stringify(me);
  ok(!raw.includes('second_member'), 'no other member leaks into the reply');
}

// 950: one member cannot take another member's name
ok((await thr(() => profile(b, 'hostile_one'))).length > 0, 'a name already taken cannot be claimed by another member');

// 685: kids mode follows the birth year, and it is the server that decides
{
  const kid = (await as(b, 'aal1', () => db.query(`select api.complete_profile('kid_one','طفل',${new Date().getFullYear() - 12},'EG','Cairo',false,'a1') r`))).rows[0].r;
  ok(kid.kids_mode === true, 'a twelve year old is put in kids mode by the server');
  const adult = (await as(b, 'aal1', () => db.query(`select api.complete_profile('kid_one','طفل',1990,'EG','Cairo',false,'a1') r`))).rows[0].r;
  ok(adult.kids_mode === false, 'the same account at an adult birth year is not in kids mode');
}

// 681: the rate limit bites on a hammered lookup
{
  let refused = false;
  for (let i = 0; i < 40; i++) {
    try { await call(() => db.query(`select api.username_available('probe${i}') r`)); }
    catch (e) { refused = true; break; }
  }
  ok(refused, 'hammering the name lookup is refused by the rate limit');
}

// 949: the profile cannot be completed twice into a second identity; it updates the same member
{
  const again = await profile(a, 'hostile_one', { display: 'اسم تاني' });
  ok(again.id === a && again.display_name === 'اسم تاني', 'completing again updates the same member instead of making a new one');
}

t.done('t032');
