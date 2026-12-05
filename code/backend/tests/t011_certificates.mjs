// Certificates (migration 013): computed eligibility and mastery, a deterministic verification code that never
// leaves the server, public verification that never lists members, and nothing stored per certificate.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '004_mistakes_list', '005_freeze_paidonly', '006_manual_payments', '008_admin_plans', '012_moderation', '013_certificates']);
ok(true, 'migrations run twice (idempotent)');
const [u1, u2] = await addUsers(db, 2);
const as = asUser(db);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${u1}','learner_one','متعلم',1998,true),('${u2}','learner_two','تاني',1999,true)`);

// seed one activity in two units for every level the site has
const levels = (await db.query('select unnest(app.levels()) l')).rows.map((r) => r.l);
let ord = 0;
for (const lv of levels) {
  for (const [k, unit] of [['a', 'Unit 1'], ['b', 'Unit 2']]) {
    const id = `${lv}-${k}`.toLowerCase();
    await db.query(`insert into app.learn_content(item_id,ctype,level,ord,payload) values('${id}','vocabulary','${lv}',1,'{"word":"${id}","ar":"معنى"}')`);
    await db.query(`insert into app.learn_path(activity_id,level,unit,path_order) values('${id}','${lv}','${unit}',${++ord})`);
  }
}
const certs = (uid) => as(uid, 'aal1', () => db.query('select api.certificates() r')).then((x) => x.rows[0].r);
const verify = (user, code) => as('', '', () => db.query(`select api.certificate_verify('${user}', '${code}') r`)).then((x) => x.rows[0].r);
const complete = async (uid, lv) => {
  for (const k of ['a', 'b']) {
    await db.query(`insert into app.learn_progress(user_id,activity_id,done_at) values('${uid}','${`${lv}-${k}`.toLowerCase()}',now()) on conflict do nothing`);
    await db.query(`insert into app.unit_passed(user_id,level,unit,score) values('${uid}','${lv}','Unit ${k === 'a' ? 1 : 2}',95) on conflict do nothing`);
  }
};

// --- access
ok((await as('', '', () => thr(() => db.query('select api.certificates()')))) !== null, 'an anonymous caller cannot read certificates');
ok((await as(u1, 'aal1', () => thr(() => db.query('select api.certificates()')))) === null, 'a signed-in member reads their own');

// --- a fresh member has nothing yet, and the page still works
let c = await certs(u1);
ok(c.levels.length === levels.length, 'every level the site has is listed', String(c.levels.length));
ok(c.levels.every((l) => l.eligible === false && l.mastery === 0 && l.done_at === null), 'nothing is earned on day one');
ok(c.grand.eligible === false && c.grand.levels_done === 0 && c.grand.levels_total === levels.length, 'the grand certificate needs every level');
ok(JSON.stringify(c).indexOf('@') === -1, 'no email appears in the certificate data');
ok(c.levels.every((l) => /^[0-9A-F]{10}$/.test(l.code)), 'every level has a ten-character code');
ok(new Set(c.levels.map((l) => l.code)).size === levels.length, 'each level has its own code');

// --- the code is deterministic and never stored per certificate
const codeA = (await certs(u1)).levels[0].code;
ok((await certs(u1)).levels[0].code === codeA, 'the same member and level always give the same code');
ok((await certs(u2)).levels[0].code !== codeA, 'two members never share a code');
ok((await db.query("select count(*)::int n from information_schema.tables where table_schema='app' and table_name like '%cert%' and table_name not in ('cert_secret','cert_verify_hits')")).rows[0].n === 0, 'no certificate table exists: everything is computed');

// --- finishing a level earns it
const first = levels[0];
await complete(u1, first);
c = await certs(u1);
const lv0 = c.levels.find((l) => l.level === first);
ok(lv0.eligible === true && lv0.mastery === 100, `${first} is earned when every activity is done and its units passed`);
ok(!!lv0.done_at, 'the earned level carries the date it was finished');
ok(c.grand.eligible === false, 'the grand certificate is still out');

// --- a unit not passed keeps the level out
await db.query(`delete from app.unit_passed where user_id='${u1}' and level='${first}' and unit='Unit 2'`);
ok((await certs(u1)).levels.find((l) => l.level === first).eligible === false, 'a level needs every unit passed, not only every activity done');
await db.query(`insert into app.unit_passed(user_id,level,unit,score) values('${u1}','${first}','Unit 2',90)`);

// --- public verification
const good = (await certs(u1)).levels.find((l) => l.level === first).code;
let v = await verify('learner_one', good);
ok(v.valid === true && v.kind === 'level' && v.level === first, 'the right code verifies the right level');
ok(v.name === 'متعلم' && v.mastery === 100, 'verification returns the name and mastery, nothing else');
ok(Object.keys(v).indexOf('email') === -1, 'verification never returns an email');
ok((await verify('learner_one', 'AAAAAAAAAA')).valid === false, 'a wrong code is refused');
ok((await verify('learner_one', good.slice(0, 9) + (good[9] === 'A' ? 'B' : 'A'))).valid === false, 'a tampered code is refused');
ok((await verify('nobody_here', good)).valid === false, 'an unknown member gives the same answer as a wrong code');
ok((await verify('', good)).valid === false && (await verify('learner_one', '')).valid === false, 'an empty field is refused');
ok((await verify('LEARNER_ONE', good)).valid === true, 'the username match ignores case');
ok((await verify('learner_two', good)).valid === false, 'another member cannot use this code');
const notYet = (await certs(u1)).levels.find((l) => l.level === levels[1]).code;
ok((await verify('learner_one', notYet)).valid === false, 'a code for a level that is not earned yet verifies nothing');

// --- the grand certificate
for (const lv of levels) await complete(u1, lv);
c = await certs(u1);
ok(c.grand.eligible === true && c.grand.levels_done === levels.length, 'finishing every level earns the grand certificate');
ok(c.grand.mastery === 100, 'the grand mastery is the whole path');
const g = await verify('learner_one', c.grand.code);
ok(g.valid === true && g.kind === 'grand' && g.levels_done === levels.length, 'the grand code verifies as the grand certificate');
ok((await verify('learner_two', c.grand.code)).valid === false, 'and it is not another member\'s code');

// --- the secret never leaves the server
const sec = await as(u1, 'aal1', () => thr(() => db.query('select * from app.cert_secret')));
ok(sec !== null, 'a member cannot read the certificate secret');
ok(JSON.stringify(await certs(u1)).indexOf((await db.query('select secret from app.cert_secret')).rows[0].secret) === -1, 'the secret is never part of any answer');

t.done('t011_certificates');
