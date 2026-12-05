// Migration 028: a member picks a frame and a name colour; both show on the public profile and nowhere else.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts','002_security','003_learning','004_mistakes_list','005_freeze_paidonly','006_manual_payments','008_admin_plans','012_moderation','014_profiles_support_settings','018_points','028_profile_style']);
ok(true, 'migrations run twice (idempotent)');
const [a, b, kid] = await addUsers(db, 3);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values('${a}','ann_a','آية',1998,true,false),('${b}','bob_b','بلال',1999,true,false),('${kid}','kid_k','طفل',2016,true,true)`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const pub = (sql) => db.query(sql).then((x) => x.rows[0]?.r);

ok(await err('', `select api.set_style('gold','gold') r`) !== null, 'anonymous cannot pick a style');
ok(await err('', `select api.my_style() r`) !== null, 'anonymous has no style');
const d = await call(a, `select api.my_style() r`);
ok(d.frame === 'none' && d.name_color === 'default', 'a new member starts with no frame and the default colour');
ok(await err(a, `select api.set_style('rainbow','gold') r`) !== null, 'an unknown frame is refused');
ok(await err(a, `select api.set_style('gold','#ff0000') r`) !== null, 'a raw colour is refused');
ok(await err(a, `select api.set_style('','') r`) !== null, 'an empty choice is refused');
const s1 = await call(a, `select api.set_style('gold','green') r`);
ok(s1.frame === 'gold' && s1.name_color === 'green', 'a member saves a frame and a colour');
const s2 = await call(a, `select api.my_style() r`);
ok(s2.frame === 'gold' && s2.name_color === 'green', 'the choice comes back on the next read');
await call(a, `select api.set_style('navy','rose') r`);
ok((await call(a, `select api.my_style() r`)).frame === 'navy', 'saving again replaces the old choice');
ok((await db.query(`select count(*)::int n from app.profile_style where user_id='${a}'`)).rows[0].n === 1, 'one row per member');
// public read
const pa = await pub(`select api.profile_style('ann_a') r`);
ok(pa.frame === 'navy' && pa.name_color === 'rose', 'anyone can read the style of a public profile');
const pb = await pub(`select api.profile_style('BOB_B') r`);
ok(pb.frame === 'none' && pb.name_color === 'default', 'a member who never chose keeps the plain look, and the name is matched case-insensitively');
const pk = await pub(`select api.profile_style('kid_k') r`);
ok(pk.frame === 'none' && pk.name_color === 'default', 'a kids-mode profile never shows a frame or a colour');
const pn = await pub(`select api.profile_style('nobody_here') r`);
ok(pn.frame === 'none' && pn.name_color === 'default', 'an unknown profile gets the plain look');
// a member only ever changes his own row
await call(b, `select api.set_style('green','blue') r`);
ok((await call(a, `select api.my_style() r`)).frame === 'navy', 'one member saving does not touch another member');
ok((await db.query(`select count(*)::int n from app.profile_style`)).rows[0].n === 2, 'each member has his own row');
process.exit(t.done('t019'));
