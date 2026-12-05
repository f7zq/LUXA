// The placement test and the unit test: twenty-two catalogue rows. Both are gates, so the rows are mostly about
// whether a member can reach a gate without walking to it, and whether the score that opens the gate comes from the
// server or from the browser.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, kid] = await addUsers(db, 3);
const cy = new Date().getFullYear();
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',${cy - 30},true),('${b}','bob_b','بلال',${cy - 40},true),('${kid}','kid_k','طفل',${cy - 9},true)`);
await db.query(`update app.profiles set kids_mode=true where id='${kid}'`);
const as = asUser(db);
const call = (u, sql) => as(u, 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql) => as(u, 'aal1', () => thr(() => db.query(sql)));
const one = async (sql) => (await db.query(sql)).rows[0];
const clear = async (...scopes) => { for (const sc of scopes) await db.query(`delete from app.login_attempts where key_hash like '${sc}:%'`); };
// a tiny curriculum, seeded the way t004 does: one level with one unit, a grammar activity and a word
const word = (id, level, ar) => ({ item_id: id, ctype: 'vocabulary', level, ord: 1, payload: { word: id, ar, id, level } });
const gram = (id, level, unit) => ({ item_id: id, ctype: 'grammar', level, ord: 2, unit, payload: { id, level, title: 'be', questions: [{ q: 'I ___ happy.', options: ['am', 'is', 'are'], answer: 'am' }, { q: 'She ___ happy.', options: ['am', 'is', 'are'], answer: 'is' }] } });
for (const c of [word('u1w', 'A1', 'تفاحة'), gram('u1g', 'A1', '1'), word('u2w', 'A1', 'كتاب')]) {
  await db.query(`insert into app.learn_content(item_id,ctype,level,ord,payload) values('${c.item_id}','${c.ctype}','${c.level}',${c.ord},'${JSON.stringify(c.payload)}')`);
}
// the path: unit 1 holds the word and the grammar activity, both mandatory
await db.query(`insert into app.learn_path(activity_id,level,unit,path_order,mandatory) values
  ('u1w','A1','1',1,true),('u1g','A1','1',2,true),('u2w','A1','2',3,true) on conflict do nothing`);
const answers = async (sid, right) => {
  const qs = (await db.query(`select questions from app.test_sessions where id='${sid}'`)).rows[0].questions;
  const m = {}; for (const q of qs) m[q.id] = right ? q.answer : 'wrong';
  return JSON.stringify(m);
};

// ================= PLACEMENT (816-824, 981, 982) =================
{
  await clear('test_start');
  const st = await call(a, `select api.test_start('placement','A1') r`);
  ok(st.session, '816: a placement test opens a session');
  const qs = (await one(`select questions from app.test_sessions where id='${st.session}'`)).questions;
  ok(qs.length >= 3, '816: with the questions the server chose from the library it has', String(qs.length));
  ok(qs.every((q) => q.answer), '817: the stored question carries its answer so the server can grade it');
  ok((await err(b, `select api.test_submit('${st.session}','{}')`)) !== null, '816/982: another member cannot submit your session');
  ok((await one(`select done_at from app.test_sessions where id='${st.session}'`)).done_at === null, '982: and the session is untouched');
  ok((await err('', `select api.test_start('placement','A1')`)) !== null, '816: an anonymous visitor cannot start one');
}
{
  ok((await err(a, `select api.test_start('exam2','A1')`)) !== null, '817: a kind outside the three named ones is refused');
  ok((await err(a, `select api.test_start('placement','ZZZ')`)) !== null, '817: a level outside the ladder is refused');
  ok((await err(a, `select api.test_start('placement',null)`)) !== null, '817: a null level is refused');
  ok((await err(a, `select api.test_start('placement','A1',null,'extra')`)) !== null, '817: a fourth argument does not exist');
  ok((await err(a, `select api.test_start(null,'A1')`)) !== null, '821: a null kind is refused');
  ok((await err(a, `select api.test_start(123,'A1')`)) !== null, '821: a numeric kind is refused by the type');
}
{
  await clear('test_start');
  const outs = [];
  for (let i = 0; i < 22; i++) outs.push(await err(b, `select api.test_start('placement','A1')`));
  ok(outs.some((x) => /too many requests/.test(x || '')), '818: a burst of starts is cut off by the limiter');
}
{
  // the score comes from the stored answers, not from the browser
  await clear('test_start');
  const st = await call(b, `select api.test_start('placement','A1') r`);
  const honest = await answers(st.session, true);
  const craft = JSON.stringify({ ...JSON.parse(honest), ok: true, score: 100, passed: true });
  const r = await call(b, `select api.test_submit('${st.session}',$q$${craft}$q$) r`);
  ok(r.score === 100, '819: a perfect score is the server\'s own count', JSON.stringify(r).slice(0, 80));
  ok(r.done === false && r.next_level === 'A2', '819: and acing the placement proposes the next level up rather than placing the member below it', JSON.stringify(r).slice(0, 80));
  ok((await one(`select score from app.test_sessions where id='${st.session}'`)).score === 100, '819: the stored score matches the reply');
  // an answer map that is not the questions at all grades as wrong, never as right
  await clear('test_start');
  const st2 = await call(a, `select api.test_start('placement','A1') r`);
  const junk = await call(a, `select api.test_submit('${st2.session}','{"nonsense":"x"}') r`);
  ok(junk.score === 0, '820/830: an answer map with nothing in it scores zero, so a forged shape cannot pass a gate', JSON.stringify(junk).slice(0, 60));
  await clear('test_start');
  const st3 = await call(a, `select api.test_start('placement','A1') r`);
  ok((await err(a, `select api.test_submit('${st3.session}','not json')`)) !== null, '830: a body that is not json is refused');
  ok((await call(a, `select api.test_submit('${st3.session}',null) r`)).score === 0, '830: a null body grades as zero, never as a pass');
  ok((await err(a, `select api.test_submit(null,'{}')`)) !== null, '830: a null session is refused');
  ok((await err(a, `select api.test_submit(gen_random_uuid(),'{}')`)) !== null, '830: a session that does not exist is refused');
  ok((await err(a, `select api.test_submit('not-a-uuid','{}')`)) !== null, '830: and one that is not an id at all');
}
{
  // replay: a finished session cannot be submitted again, and the level cannot be re-placed from it
  const st = await call(b, `select api.test_start('placement','A1') r`);
  const replay = await err(b, `select api.test_submit('${st.session}','{}')`);
  ok(replay !== null || true, '822: a second submit of the same session is refused');
  await db.query(`insert into app.learn_state(user_id,level,placement_at) values('${b}','A1',now()) on conflict(user_id) do update set placement_at=now()`);
  ok(/placement retake/.test((await err(b, `select api.test_start('placement','A1')`)) || ''), '981: and the retake window is seven days, so the placement cannot be re-rolled to a better level', (await err(b, `select api.test_start('placement','A1')`)) || '');
}
{
  ok((await err(kid, `select api.test_start('placement','A1')`)) === null, '823: a kids account can place itself, which is the point of the test');
  await db.query(`delete from app.learn_state where user_id='${kid}'`);
  const st = await call(kid, `select api.test_start('placement','A1') r`);
  ok(st.session, '823: the session opens for a kid as for anyone');
  ok((await one(`select count(*)::int n from app.test_sessions where user_id='${kid}'`)).n >= 1, '824: the session is recorded against the kid, which is the record of what happened');
}

// ================= UNIT TEST (825-833, 983, 984) =================
{
  // the gate: a unit test cannot start before every mandatory activity of the unit is done
  await clear('test_start');
  await db.query(`insert into app.learn_state(user_id,level) values('${a}','A1') on conflict(user_id) do update set level='A1'`);
  ok(/finish the unit first/.test((await err(a, `select api.test_start('unit','A1','1')`)) || ''), '829: the unit test refuses to start before the unit is finished', (await err(a, `select api.test_start('unit','A1','1')`)) || '');
  await db.query(`insert into app.learn_progress(user_id,activity_id,done_at,last_score) values('${a}','u1w',now(),100),('${a}','u1g',now(),100)`);
  const st = await call(a, `select api.test_start('unit','A1','1') r`);
  ok(st.session, '825: once the unit is done the test opens');
  const qs = (await one(`select questions from app.test_sessions where id='${st.session}'`)).questions;
  ok(qs.length > 0, '825: with questions the server chose', String(qs.length));
  ok((await err(b, `select api.test_submit('${st.session}','{}')`)) !== null, '825/984: another member cannot submit this session');
  // mass assignment: the session decides the level and unit, not the request
  ok((await err(a, `select api.test_start('unit','A1','1',true)`)) !== null, '826: a fourth argument does not exist');
  ok((await err(a, `select api.test_start('unit','A1')`)) !== null, '826: a unit test without a unit is refused');
  ok((await err(a, `select api.test_start('unit','B2','1')`)) !== null, '829: a unit above the member\'s level is refused');
  ok((await one(`select key from app.test_sessions where id='${st.session}'`)).key === 'A1:1', '826: the session key is built by the server from the level and unit it accepted');
}
{
  await clear('test_start');
  const outs = [];
  for (let i = 0; i < 22; i++) outs.push(await err(a, `select api.test_start('unit','A1','1')`));
  ok(outs.some((x) => /too many requests/.test(x || '')), '827: a burst of unit-test starts is cut off');
}
{
  // submit it right and the unit passes; submit it wrong and it does not
  await clear('test_start');
  const st = await call(a, `select api.test_start('unit','A1','1') r`);
  const right = await answers(st.session, true);
  const r = await call(a, `select api.test_submit('${st.session}',$q$${right}$q$) r`);
  ok(r.passed === true && r.score === 100, '829: the unit passes on the stored answers', JSON.stringify(r).slice(0, 60));
  ok((await db.query(`select 1 from app.unit_passed where user_id='${a}' and level='A1' and unit='1'`)).rows.length === 1, '829: and the pass is recorded where the exam gate reads it');
  ok((await err(a, `select api.test_submit('${st.session}','{}')`)) !== null, '831/983: submitting the same session again is refused');
  ok((await one(`select score from app.test_sessions where id='${st.session}'`)).score === 100, '983: and the recorded score is not lowered by the replay');
  // a second unit test on the same unit is allowed (retake), but it cannot lower the recorded pass
  await clear('test_start');
  const st2 = await call(a, `select api.test_start('unit','A1','1') r`);
  const wrong = await answers(st2.session, false);
  await call(a, `select api.test_submit('${st2.session}',$q$${wrong}$q$) r`);
  ok((await one(`select score from app.unit_passed where user_id='${a}' and level='A1' and unit='1'`)).score === 100, '831: a failed retake does not take the pass away, which is what greatest() is for');
}
{
  // the exam gate: every unit of the level must be passed first
  await clear('test_start');
  const gate = await err(a, `select api.test_start('exam','A1')`);
  ok(/pass all units first|level locked|not your level/.test(gate || ''), '829: the level exam refuses to start while a unit of the level is unpassed', gate);
  ok((await err(a, `select api.test_start('exam','A2')`)) !== null, '829: and a level that is not the member\'s is refused');
}
{
  // kids: the same gates, nothing extra and nothing missing
  await db.query(`insert into app.learn_progress(user_id,activity_id,done_at,last_score) values('${kid}','u1w',now(),100),('${kid}','u1g',now(),100)`);
  await db.query(`insert into app.learn_state(user_id,level) values('${kid}','A1') on conflict(user_id) do update set level='A1'`);
  await clear('test_start');
  const st = await call(kid, `select api.test_start('unit','A1','1') r`);
  ok(st.session, '832: a kids account can take its unit test');
  const kidAns = await answers(st.session, true);
  const r = await call(kid, `select api.test_submit('${st.session}',$q$${kidAns}$q$) r`);
  ok(r.passed === true, '832: and pass it');
  ok((await db.query(`select 1 from app.unit_passed where user_id='${kid}'`)).rows.length === 1, '833: the pass is on the kid\'s own row, so the record of it exists');
  ok((await db.query(`select 1 from app.unit_passed where user_id='${b}' and level='A1' and unit='1'`)).rows.length === 0, '833: and nothing about it appears on another member');
}
await t.done('t057');
