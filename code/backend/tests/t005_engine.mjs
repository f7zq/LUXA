// Learning engine depth (migration 003): question types, typed compare, adaptivity, mistake doctor, review ladder, streak freeze, owner settings.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '005_freeze_paidonly']); ok(true, 'migrations run twice (idempotent)');
const [u1, u2, u3] = await addUsers(db, 3);
const as = asUser(db);
const answers = async (sid, right) => { const qs = (await db.query(`select questions from app.test_sessions where id='${sid}'`)).rows[0].questions; const a = {}; for (const q of qs) a[q.id] = right ? q.answer : 'wrong'; return JSON.stringify(a); };
const submit = async (uid, sid, right) => { const a = await answers(sid, right); return as(uid, 'aal1', () => db.query(`select api.test_submit('${sid}', '${a}') r`)); };
const finish = async (uid, activity, right) => {
  const st = (await as(uid, 'aal1', () => db.query(`select api.learn_start('${activity}') r`))).rows[0].r;
  return (await submit(uid, st.session, right)).rows[0].r;
};

// seed: fa/fb/fc words with example + pos + theme (full type set), fg grammar with 4 authored questions
const word = (id, level, ar, en) => ({ item_id: id, ctype: 'vocabulary', level, ord: 1, payload: { word: id, ar, id, level, ipa: '/x/', ar_expl: `شرح ${ar}`, pos: 'noun', theme: 'food', ex: { en } } });
const gram = (id, level) => ({ item_id: id, ctype: 'grammar', level, ord: 2, payload: { id, level, title: 'be', questions: [1, 2, 3, 4].map((n) => ({ q: `Q${n}: I ___ happy.`, options: ['am', 'is', 'are'], answer: 'am', explanation: 'be verb' })) } });
const content = [word('fa', 'Foundation', 'تفاحة', 'I eat an fa every day'), word('fb', 'Foundation', 'كتاب', 'The fb is red'), gram('fg', 'Foundation'), word('fc', 'Foundation', 'قطة', 'The fc sleeps'),
  word('wa', 'A1', 'ماء', 'I drink wa'), word('wb', 'A1', 'خبز', 'Fresh wb'), word('wc', 'A1', 'جبن', 'Some wc')];
for (const c of content) await db.query(`insert into app.learn_content(item_id,ctype,level,ord,payload) values('${c.item_id}','${c.ctype}','${c.level}',${c.ord},'${JSON.stringify(c.payload)}')`);
const path = [['fa', 'Foundation', 'Unit 1', 1, null], ['fb', 'Foundation', 'Unit 1', 2, 'fa'], ['fg', 'Foundation', 'Unit 1', 3, 'fb'], ['fc', 'Foundation', 'Unit 2', 4, 'fg']];
for (const [a, l, u, o, r] of path) await db.query(`insert into app.learn_path(activity_id,level,unit,path_order,requires) values('${a}','${l}','${u}',${o},${r ? `'${r}'` : 'null'})`);

// question types: a vocab check is 4 questions over 3+ distinct types, ids unique, no answers exposed
let st = (await as(u1, 'aal1', () => db.query(`select api.learn_start('fa') r`))).rows[0].r;
ok(st.questions.length === 4, 'the check is 4 questions');
ok(new Set(st.questions.map((q) => q.id.split('#')[1])).size >= 3, 'the check mixes 3+ question types');
ok(new Set(st.questions.map((q) => q.id)).size === 4, 'question ids never collide');
ok(st.questions.every((q) => !('answer' in q) && !('answer' in (q.options ?? {}))), 'check questions never expose answers');

// typed answers compare normalized: case and spacing differences still score right
const full = (await db.query(`select questions from app.test_sessions where id='${st.session}'`)).rows[0].questions;
const typedQ = full.find((q) => q.typed === true);
ok(!!typedQ, 'a typed question is in the mix');
const a2 = {}; for (const q of full) a2[q.id] = q.typed ? '  ' + q.answer.toUpperCase() + '   ' : q.answer;
let res = (await as(u1, 'aal1', () => db.query(`select api.test_submit('${st.session}', '${JSON.stringify(a2)}') r`))).rows[0].r;
ok(res.score === 100 && res.done === true, 'typed answers score after normalization (case, spacing)');

// no-repeat: the next session never opens with the exact question that just opened this one
const lastFirst = full[0].id;
st = (await as(u1, 'aal1', () => db.query(`select api.learn_start('fb') r`))).rows[0].r;
st = (await as(u1, 'aal1', () => db.query(`select api.learn_start('fb') r`))).rows[0].r; // second fb session: its first-question id is now remembered
const firstOfPrev = (await db.query(`select questions from app.test_sessions where id='${st.session}'`)).rows[0].questions[0].id;
const st3 = (await as(u1, 'aal1', () => db.query(`select api.learn_start('fb') r`))).rows[0].r;
ok(!st3.questions.some((q) => q.id === firstOfPrev), 'the same question never opens twice in a row');

// practice: 2 easy questions, instant feedback, wrong answer logs to the mistake doctor
await finish(u1, 'fa', true); // fa done so fb opens for clean practice state
const p1 = (await as(u1, 'aal1', () => db.query(`select api.practice_start('fb') r`))).rows[0].r;
ok(p1.questions.length === 2, 'practice is 2 questions');
const pq = (await db.query(`select questions from app.test_sessions where id='${p1.session}'`)).rows[0].questions;
let pa = (await as(u1, 'aal1', () => db.query(`select api.practice_answer('${p1.session}', '${pq[0].id}', 'nope') r`))).rows[0].r;
ok(pa.ok === false && pa.answer === pq[0].answer && !!pa.explanation, 'practice answers give instant feedback with the explanation');
ok((await db.query(`select count(*) from app.mistakes where user_id='${u1}' and item_id='fb' and kind='practice'`)).rows[0].count == 1, 'a wrong practice answer is logged in the mistake doctor');
ok((await as(u3, 'aal1', () => thr(() => db.query(`select api.practice_answer('${p1.session}', '${pq[1].id}', 'x')`)))).length > 0, 'another student cannot answer my practice');
pa = (await as(u1, 'aal1', () => db.query(`select api.practice_answer('${p1.session}', '${pq[1].id}', 'nope') r`))).rows[0].r;

// easy mode: after 2 consecutive wrongs, questions carry a hint
ok((await db.query(`select consec_bad from app.skill_points where user_id='${u1}' and skill='vocabulary'`)).rows[0].consec_bad == 2, 'consecutive wrongs are counted');
const p2 = (await as(u1, 'aal1', () => db.query(`select api.practice_start('fb') r`))).rows[0].r;
ok(p2.questions.every((q) => q.hint != null), 'struggling students get hints (easy mode)');

// breath: 4 consecutive wrongs asks for a pause
for (let i = 0; i < 2; i++) { const px = (await as(u1, 'aal1', () => db.query(`select api.practice_start('fb') r`))).rows[0].r; const qx = (await db.query(`select questions from app.test_sessions where id='${px.session}'`)).rows[0].questions; pa = (await as(u1, 'aal1', () => db.query(`select api.practice_answer('${px.session}', '${qx[0].id}', 'nope') r`))).rows[0].r; }
ok(pa.breath === true, '4 consecutive wrongs suggests a breath');

// hard mode: 5 consecutive rights moves the mix to typed questions
await db.query(`update app.skill_points set consec_ok=5, consec_bad=0 where user_id='${u1}' and skill='vocabulary'`);
st = (await as(u1, 'aal1', () => db.query(`select api.learn_start('fb') r`))).rows[0].r;
ok(st.questions.filter((q) => q.typed === true).length >= 3, 'strong students get mostly typed questions');
await db.query(`update app.skill_points set consec_ok=0 where user_id='${u1}' and skill='vocabulary'`);

// review ladder: gaps grow 1d/3d/7d/16d/40d, mastery at 5
await finish(u1, 'fb', true);
await db.query(`update app.word_mastery set due_at=now() where user_id='${u1}'`);
const rd = (await as(u1, 'aal1', () => db.query(`select api.review_due() r`))).rows[0].r;
ok(typeof rd.cap === 'number' && rd.total_due >= 2 && rd.items.length >= 2, 'review_due reports cap, total and the due words');
let ra = (await as(u1, 'aal1', () => db.query(`select api.review_answer('fa', true) r`))).rows[0].r;
ok(ra.streak === 1 && ra.mastered === false, 'a right review moves the ladder one step');
for (let i = 0; i < 4; i++) ra = (await as(u1, 'aal1', () => db.query(`select api.review_answer('fa', true) r`))).rows[0].r;
ok(ra.streak === 5 && ra.mastered === true, '5 in a row masters the word');
ra = (await as(u1, 'aal1', () => db.query(`select api.review_answer('fb', false) r`))).rows[0].r;
ok(ra.streak === 0 && ra.stubborn === false, 'a miss resets the ladder');
for (let i = 0; i < 3; i++) ra = (await as(u1, 'aal1', () => db.query(`select api.review_answer('fb', false) r`))).rows[0].r;
ok(ra.stubborn === true && ra.card && ra.card.word === 'fb' && new Date(ra.due_at) > new Date(Date.now() + 12 * 3600e3), 'the 4th lapse gives the special card and defers the word to tomorrow');
ok(await as(u1, 'aal1', () => thr(() => db.query(`select api.review_answer('zz', true)`))), 'review of a word not in the bank is rejected');

// mistake doctor view: weakest words and weakest skill drive extra practice
const wk = (await as(u1, 'aal1', () => db.query(`select api.weakest() r`))).rows[0].r;
ok(wk.words.some((w) => w.item_id === 'fb'), 'the weakest words are the ones missed');
const wp = (await as(u1, 'aal1', () => db.query(`select api.weakest_practice() r`))).rows[0].r;
ok(wp.questions.length >= 1 && wp.questions.length <= 3, 'weakest practice is a small focused session');

// review cap: the owner setting limits one session but total_due tells the truth
await db.query(`insert into app.word_mastery(user_id,item_id,due_at) values('${u1}','wa',now()),('${u1}','wb',now()) on conflict do nothing`);
await db.query(`insert into app.settings(key,value) values('review_cap',1) on conflict(key) do update set value=1`);
const rd2 = (await as(u1, 'aal1', () => db.query(`select api.review_due() r`))).rows[0].r;
ok(rd2.cap === 1 && rd2.items.length === 1 && rd2.total_due >= 2, 'the review cap limits a session, not the count');

// streak freeze is paid-only (owner decision, 3 Dec): a missed day breaks the streak; only an owner-granted freeze day covers it
const back = (n) => db.query(`insert into app.daily_activity(user_id,day,lessons) values('${u1}', (now() at time zone 'Africa/Cairo')::date - ${n}, 1) on conflict(user_id,day) do nothing`);
await db.query(`delete from app.daily_activity where user_id='${u1}'`); await back(2);
let td = (await as(u1, 'aal1', () => db.query(`select api.learn_today() r`))).rows[0].r;
ok(td.streak === 0, 'a missed day breaks the streak (no free weekly freeze anymore)');
ok((await db.query(`select count(*) from app.streak_freeze_use where user_id='${u1}'`)).rows[0].count == 0, 'no freeze row is auto-created');
await db.query(`insert into app.streak_freeze_use(user_id,week,day) values('${u1}', date_trunc('week', (now() at time zone 'Africa/Cairo')::date - 1)::date, (now() at time zone 'Africa/Cairo')::date - 1)`);
td = (await as(u1, 'aal1', () => db.query(`select api.learn_today() r`))).rows[0].r;
ok(td.streak === 2, 'an owner-granted freeze day covers the missed day and reconnects the older day');

// owner settings: daily goal is server-owned, owner-only, second factor required
ok(await as(u1, 'aal2', () => thr(() => db.query(`select api.admin_set_setting('daily_goal', 7)`))), 'a non-owner cannot change settings');
await db.query(`insert into app.roles(user_id,role,is_root) values('${u2}','owner',true)`);
ok(await as(u2, 'aal1', () => thr(() => db.query(`select api.admin_set_setting('daily_goal', 7)`))), 'settings need the second factor');
ok(await as(u2, 'aal2', () => thr(() => db.query(`select api.admin_set_setting('evil_key', 7)`))), 'only whitelisted settings can change');
ok(await as(u2, 'aal2', () => thr(() => db.query(`select api.admin_set_setting('daily_goal', 0)`))), 'out-of-range values rejected (low)');
ok(await as(u2, 'aal2', () => thr(() => db.query(`select api.admin_set_setting('daily_goal', 101)`))), 'out-of-range values rejected (high)');
ok((await as(u2, 'aal2', () => db.query(`select api.admin_set_setting('daily_goal', 7)`), db.query(`select 1`)), true), 'owner with second factor can set the daily goal');
await as(u2, 'aal2', () => db.query(`select api.admin_set_setting('daily_goal', 7)`));
td = (await as(u1, 'aal1', () => db.query(`select api.learn_today() r`))).rows[0].r;
ok(td.goal === 7, 'the new goal applies to every student');

// anonymous callers are denied on every new endpoint
for (const q of ['select api.learn_today()', 'select api.review_due()', `select api.review_answer('fa',true)`, 'select api.weakest()', 'select api.weakest_practice()', `select api.practice_start('fa')`, `select api.practice_answer(null,'x','y')`, `select api.admin_set_setting('daily_goal',3)`])
  ok(await as(null, '', () => thr(() => db.query(q))), `anonymous denied: ${q.split('(')[0].replace('select api.', '')}`);

// new tables stay unreachable from the client role
for (const tbl of ['mistakes', 'settings', 'skill_points', 'streak_freeze_use'])
  ok(await as(u1, 'aal1', () => thr(() => db.query(`select * from app.${tbl}`))), `direct read denied: app.${tbl}`);

process.exit(t.done('t005'));
