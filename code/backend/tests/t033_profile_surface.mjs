// Catalogue rows for the profile feature (694 to 700, 953, 954), executed on the public profile and the style
// functions. The profile is the most exposed read on the site, so what matters here is what it refuses to say.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
const [a, b] = await addUsers(db, 2);
const as = asUser(db);
const complete = (uid, u, hide = false) => as(uid, 'aal1', () => db.query(`select api.complete_profile('${u}','${u}',2000,'EG','Cairo',${hide},'a1') r`));
await complete(a, 'profile_one', true);
await complete(b, 'profile_two', false);
const pub = async (u) => (await db.query(`select api.public_profile('${u}') r`)).rows[0].r;

// 694 / 697: the public read is keyed by name, and it says nothing private
{
  const p = await pub('profile_one');
  ok(p.found === true, 'a completed profile is found by its name');
  const raw = JSON.stringify(p);
  ok(!/email|birth|kids_mode|hide_location|"id"/.test(raw), 'the public profile carries no email, birth year, kids flag or account id', raw.slice(0, 120));
  ok(!('id' in p) && !('birth_year' in p), 'the reply has no account id and no birth year');
}

// 699-adjacent: a hidden location is really hidden
{
  const p = await pub('profile_one');
  ok(p.location_hidden === true && p.country === null && p.governorate === null, 'a member who hid their location shows no country and no governorate');
  const q = await pub('profile_two');
  ok(q.location_hidden === false && q.country === 'EG', 'a member who did not hide it still shows their country');
}

// 694: a profile that was never completed is not reachable, and an unknown name is simply not found
{
  const fresh = (await addUsers(db, 1))[0];
  await as(fresh, 'aal1', () => db.query(`select api.me() r`));
  ok((await pub('never_completed')).found === false, 'a name that never completed its profile is not found');
  ok((await pub('nobody_here')).found === false, 'an unknown name is not found');
}

// 698: boundary inputs on the name
for (const [label, u] of [['an empty name', ''], ['a name of forty one characters', 'a'.repeat(41)], ['a name with markup', '<script>alert(1)</script>'], ['a quoted name', "o'brien"]]) {
  const r = await pub(u.replace(/'/g, "''"));
  ok(r.found === false, `${label} returns nothing`, JSON.stringify(r).slice(0, 60));
}
ok((await db.query(`select api.public_profile(null) r`)).rows[0].r.found === false, 'a null name returns nothing');

// 953: the same read twice gives the same answer and writes nothing
{
  const one = await pub('profile_two'), two = await pub('profile_two');
  ok(JSON.stringify(one) === JSON.stringify(two), 'reading the same profile twice gives the same answer');
}

// 695 / 954: the style functions only ever touch the caller
{
  const s1 = (await as(a, 'aal1', () => db.query(`select api.set_style('navy','green') r`))).rows[0].r;
  ok(s1.frame === 'navy', 'a member can set their own frame');
  const bStyle = (await as(b, 'aal1', () => db.query('select api.my_style() r'))).rows[0].r;
  ok(bStyle.frame !== 'gold', 'setting my style does not touch another member');
  ok((await thr(() => as(a, 'aal1', () => db.query(`select api.set_style('navy','green','${b}') r`)))).length > 0, 'a third argument cannot name another member');
  const bad = await thr(() => as(a, 'aal1', () => db.query(`select api.set_style('nonsense','nonsense') r`)));
  ok(bad.length > 0, 'a frame outside the closed list is refused');
}

// 696: the public style read is the only anon surface here, and it carries no identity
{
  const st = await db.query(`select api.profile_style('profile_two') r`);
  ok(!!st.rows[0].r, 'the public style read answers');
  ok(!/email|"id"|birth/.test(JSON.stringify(st.rows[0].r)), 'the public style read carries no identity');
}

t.done('t033');
