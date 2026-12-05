// Learning engine (migration 003): gates, completion, mastery ladder, notes/favs, placement, unit tests, level exam.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const db = await makeDb(['001_accounts', '002_security', '003_learning', '005_freeze_paidonly']); ok(true, 'migrations run twice (idempotent)');
const [u1, u2] = await addUsers(db, 2);
const as = asUser(db);
const answers = async (sid, right) => { const qs = (await db.query(`select questions from app.test_sessions where id='${sid}'`)).rows[0].questions; const a = {}; for (const q of qs) a[q.id] = right ? q.answer : 'wrong'; return JSON.stringify(a); };
const submit = async (uid, sid, right) => { const a = await answers(sid, right); return as(uid, 'aal1', () => db.query(`select api.test_submit('${sid}', '${a}') r`)); };
// finishing an activity = start its check, answer it (right or wrong), submit: the same path the browser takes
const finish = async (uid, activity, right) => {
  const st = (await as(uid, 'aal1', () => db.query(`select api.learn_start('${activity}') r`))).rows[0].r;
  return (await submit(uid, st.session, right)).rows[0].r;
};

// seed a tiny curriculum: Foundation = Unit 1 (fa, fb words + fg grammar), Unit 2 (fc); A1 = Unit 1 (wa, wb)
const word = (id, level, ar) => ({ item_id: id, ctype: 'vocabulary', level, ord: 1, payload: { word: id, ar, id, level } });
const gram = (id, level) => ({ item_id: id, ctype: 'grammar', level, ord: 2, payload: { id, level, title: 'be', questions: [{ q: 'I ___ happy.', options: ['am', 'is', 'are'], answer: 'am' }, { q: 'She ___ happy.', options: ['am', 'is', 'are'], answer: 'is' }] } });
const content = [word('fa', 'Foundation', 'تفاحة'), word('fb', 'Foundation', 'كتاب'), gram('fg', 'Foundation'), word('fc', 'Foundation', 'قطة'), word('wa', 'A1', 'ماء'), word('wb', 'A1', 'خبز'), word('wc', 'A1', 'جبن'), word('wd', 'A1', 'لبن'),
  ...['A2', 'B1', 'B2'].flatMap((lv) => ['a', 'b', 'c', 'd'].map((k, i) => word(`${lv.toLowerCase()}${k}`, lv, `${lv}-معنى-${i}`)))];
for (const c of content) await db.query(`insert into app.learn_content(item_id,ctype,level,ord,payload) values('${c.item_id}','${c.ctype}','${c.level}',${c.ord},'${JSON.stringify(c.payload)}')`);
const path = [['fa', 'Foundation', 'Unit 1', 1, null], ['fb', 'Foundation', 'Unit 1', 2, 'fa'], ['fg', 'Foundation', 'Unit 1', 3, 'fb'], ['fc', 'Foundation', 'Unit 2', 4, 'fg'], ['wa', 'A1', 'Unit 1', 5, 'fc'], ['wb', 'A1', 'Unit 1', 6, 'wa']];
for (const [a, l, u, o, r] of path) await db.query(`insert into app.learn_path(activity_id,level,unit,path_order,requires) values('${a}','${l}','${u}',${o},${r ? `'${r}'` : 'null'})`);

// overview for a new student
let ov = await as(u1, 'aal1', () => db.query('select api.learn_overview() r'));
ok(ov.rows[0].r.level === 'Foundation' && ov.rows[0].r.placed === false, 'new student starts at Foundation, not yet placed');
ok(ov.rows[0].r.continue.activity_id === 'fa', 'first activity is the starting point');
ok(ov.rows[0].r.levels.find((l) => l.level === 'B2').state === 'locked', 'later levels locked');

// gating: the chain and the unit gate
ok(await as(u1, 'aal1', () => thr(() => db.query(`select api.learn_open('fb')`))), 'second activity locked until the first is done');
ok(await as(u1, 'aal1', () => thr(() => db.query(`select api.learn_start('fb')`))), 'its check cannot be started while locked');
ok(await as(u1, 'aal1', () => thr(() => db.query(`select api.learn_open('fc')`))), 'unit 2 locked at the start');
ok(await as(u1, 'aal1', () => thr(() => db.query(`select api.learn_open('wa')`))), 'A1 locked while on Foundation');
await finish(u1, 'fa', true);
ok(!(await as(u1, 'aal1', () => thr(() => db.query(`select api.learn_open('fb')`)))), 'first activity done opens the second');
ok(await as(u1, 'aal1', () => thr(() => db.query(`select api.learn_open('fc')`))), 'unit 2 still locked: unit 1 test not passed');
ok((await finish(u1, 'fa', false)).done === false, 'a failed redo of a finished activity reports not done');
ok((await as(u1, 'aal1', () => db.query(`select api.learn_open('fa') r`))).rows[0].r.done === true, 'a failed redo does not undo the finished state');
ok((await finish(u1, 'fb', false)).done === false, 'score under 80 does not complete');
ok((await as(u1, 'aal1', () => db.query(`select api.learn_open('fb') r`))).rows[0].r.done === false, 'a failed first try leaves the activity not done');
// redo keeps old mistakes

const wrongBefore = (await as(u1, 'aal1', () => db.query(`select api.learn_open('fb') r`))).rows[0].r.wrong;
ok(wrongBefore.length === 4 && wrongBefore.some((w) => w.q.includes('fb')), 'the missed questions are kept for the redo (4-question check)');
ok((await finish(u1, 'fb', true)).done === true, 'score 80+ completes');
ok((await as(u1, 'aal1', () => db.query(`select api.learn_open('fb') r`))).rows[0].r.wrong.length === 0, 'a clean pass clears the mistakes');
ok(!('questions' in (await as(u1, 'aal1', () => db.query(`select api.learn_open('fb') r`))).rows[0].r.payload), 'an opened lesson never carries its answers');
// a word done enters the mastery bank due in 5 minutes
ok((await db.query(`select count(*) from app.word_mastery where user_id='${u1}' and item_id='fa' and streak=0`)).rows[0].count == 1, 'finished word enters the mastery bank');

// unit test: needs the unit finished, questions carry no answers, 80% passes
ok(await as(u1, 'aal1', () => thr(() => db.query(`select api.test_start('unit','Foundation','Unit 1')`))), 'unit test locked until the unit is finished');
ok((await finish(u1, 'fg', false)).done === false, 'two-question grammar check: all wrong fails');
ok((await finish(u1, 'fg', true)).done === true, 'two-question grammar check: all right completes');
let st = (await as(u1, 'aal1', () => db.query(`select api.test_start('unit','Foundation','Unit 1') r`))).rows[0].r;
ok(st.questions.length > 0 && !('answer' in st.questions[0]) && !('answer' in (st.questions[0].options ?? {})), 'test questions never expose answers');
ok(st.questions.every((q) => q.typed === true || (Array.isArray(q.options) && q.options.length >= 3)), 'every question is typed or has 3+ options');
ok(new Set(st.questions.map((q) => q.id)).size === st.questions.length, 'every question has its own id (a lesson with two questions does not collide)');
ok(st.questions.filter((q) => q.id.startsWith('fg#')).length === 2, 'both questions of a two-question grammar lesson are in the unit test');
ok(st.questions.every((q) => !('item' in q)), 'the lesson id behind a question is not sent to the browser');
let res = (await submit(u1, st.session, false)).rows[0].r;
ok(res.passed === false && res.score === 0, 'all wrong fails the unit test');
ok(res.weak.length >= 2, 'the failed unit test reports the weak lessons');
const failedSession = st.session;
const rt = (await as(u1, 'aal1', () => db.query(`select api.test_retry('${failedSession}') r`))).rows[0].r;
ok(rt.questions.length === st.questions.length, 'retry brings back only the missed questions');
const rres = (await submit(u1, rt.session, true)).rows[0].r;
ok(rres.kind === 'retry' && rres.passed === true, 'the retry is scored');
ok(await as(u1, 'aal1', () => thr(() => db.query(`select api.learn_open('fc')`))), 'a passed retry does NOT open the next unit (only the unit test does)');
ok(await as(u2, 'aal1', () => thr(() => db.query(`select api.test_retry('${failedSession}')`))), 'another student cannot retry my session');
st = (await as(u1, 'aal1', () => db.query(`select api.test_start('unit','Foundation','Unit 1') r`))).rows[0].r;
res = (await submit(u1, st.session, true)).rows[0].r;
ok(res.passed === true && res.score === 100, 'all right passes the unit test');
ok(!(await as(u1, 'aal1', () => thr(() => db.query(`select api.learn_open('fc')`)))), 'unit 1 passed opens unit 2');
ok(await as(u1, 'aal1', () => thr(async () => db.query(`select api.test_submit('${st.session}', '{}')`))), 'a finished test session cannot be reused');

// level exam: needs every unit passed, passing unlocks A1
ok(await as(u1, 'aal1', () => thr(() => db.query(`select api.test_start('exam','Foundation')`))), 'level exam locked until all units pass');
await finish(u1, 'fc', true);
st = (await as(u1, 'aal1', () => db.query(`select api.test_start('unit','Foundation','Unit 2') r`))).rows[0].r;
await submit(u1, st.session, true);
st = (await as(u1, 'aal1', () => db.query(`select api.test_start('exam','Foundation') r`))).rows[0].r;
res = (await submit(u1, st.session, true)).rows[0].r;
ok(res.level_done === true, 'exam passed, level done');
ov = await as(u1, 'aal1', () => db.query('select api.learn_overview() r'));
ok(ov.rows[0].r.level === 'A1' && ov.rows[0].r.levels.find((l) => l.level === 'Foundation').state === 'done', 'passing the exam moves the student to A1');
ok(!(await as(u1, 'aal1', () => thr(() => db.query(`select api.learn_open('wa')`)))), 'A1 activities open after the exam');

// mastery ladder: five straight right answers master the word; a wrong one restarts it
for (let i = 0; i < 5; i++) await as(u1, 'aal1', () => db.query(`select api.review_answer('fa', true)`));
ok((await db.query(`select streak from app.word_mastery where user_id='${u1}' and item_id='fa'`)).rows[0].streak === 5, 'five right answers in a row');
const rr = (await as(u1, 'aal1', () => db.query(`select api.review_answer('fa', true) r`))).rows[0].r;
ok(rr.mastered === true, 'word mastered at streak 5');
await as(u1, 'aal1', () => db.query(`select api.review_answer('fa', false)`));
ok((await db.query(`select streak, lapses from app.word_mastery where user_id='${u1}' and item_id='fa'`)).rows[0].lapses == 1, 'a wrong answer lapses the word');
ok((await db.query(`select streak from app.word_mastery where user_id='${u1}' and item_id='fa'`)).rows[0].streak === 0, 'a wrong answer restarts the streak');
ok(await as(u1, 'aal1', () => thr(() => db.query(`select api.review_answer('fc', true)`))) === null, 'a word in the bank can be reviewed');
ok(await as(u2, 'aal1', () => thr(() => db.query(`select api.review_answer('fa', true)`))), 'another student cannot review your word');

// notes and favorites
await as(u1, 'aal1', () => db.query(`select api.note_set('fa','my note')`));
ok((await as(u1, 'aal1', () => db.query(`select api.learn_open('fa') r`))).rows[0].r.note === 'my note', 'private note saved and shown');
await as(u1, 'aal1', () => db.query(`select api.note_set('fa','')`));
ok((await as(u1, 'aal1', () => db.query(`select api.learn_open('fa') r`))).rows[0].r.note === null, 'empty note deletes it');
ok((await as(u1, 'aal1', () => db.query(`select api.fav_toggle('fa') r`))).rows[0].r === true, 'favorite on');
ok((await as(u1, 'aal1', () => db.query(`select api.fav_toggle('fa') r`))).rows[0].r === false, 'favorite off');

// adaptive placement for a fresh student: start A1, 5/5 climbs, staying puts the level
const place = async (uid, lv, right) => {
  const s = (await as(uid, 'aal1', () => db.query(`select api.test_start('placement','${lv}') r`))).rows[0].r;
  return (await submit(uid, s.session, right)).rows[0].r;
};
let p = await place(u2, 'A1', true);
ok(p.done === false && p.next_level === 'A2', 'placement: strong round climbs a level');
p = await place(u2, 'A2', true); p = await place(u2, 'B1', true);
ok(p.next_level === 'B2', 'placement keeps climbing');
p = await place(u2, 'B2', true);
ok(p.done === true && p.level === 'B2', 'placement stops at the top');
ov = await as(u2, 'aal1', () => db.query('select api.learn_overview() r'));
ok(ov.rows[0].r.level === 'B2', 'placement sets the level directly');
ok(await as(u2, 'aal1', () => thr(() => db.query(`select api.test_start('placement','A1')`))), 'placement retake blocked for 7 days');
ok((await as(u2, 'aal1', () => db.query('select api.learn_overview() r'))).rows[0].r.levels.filter((l) => l.state === 'done').length === 4, 'lower levels read as done after placement');

// weak placement: fail at A1 drops to Foundation
const [u3] = [null]; const ids3 = await addUsers(db, 1); const u4 = ids3[0];
p = await place(u4, 'A1', false);
ok(p.done === false && p.next_level === 'Foundation', 'weak round drops a level');
p = await place(u4, 'Foundation', false);
ok(p.done === true && p.level === 'Foundation', 'failing the bottom stops there');

// placement: one level easier, never harder
const easier = (uid) => as(uid, 'aal1', () => db.query('select api.placement_easier() r'));
const [u6] = await addUsers(db, 1);
for (const lv of ['A1', 'A2', 'B1', 'B2']) p = await place(u6, lv, true);
ok(p.done === true && p.level === 'B2', 'student placed at B2');
const lvlBefore = (await as(u6, 'aal1', () => db.query('select api.learn_overview() r'))).rows[0].r.level;
await easier(u6);
const lvlAfter = (await as(u6, 'aal1', () => db.query('select api.learn_overview() r'))).rows[0].r.level;
ok(['Foundation','A1','A2','B1','B2'].indexOf(lvlAfter) === Math.max(0, ['Foundation','A1','A2','B1','B2'].indexOf(lvlBefore) - 1), 'one level easier moves exactly one step down');
ok((await thr(() => easier(u1))) === 'no fresh placement', 'a student with no fresh placement cannot change level');
// daily goal and day streak
const today = async (uid) => (await as(uid, 'aal1', () => db.query('select api.learn_today() r'))).rows[0].r;
let td = await today(u1);
ok(td.goal === 3 && td.done >= 1 && td.streak === 1, 'a passed lesson counts toward today and starts a 1-day streak');
const back = (n) => db.query(`insert into app.daily_activity(user_id,day,lessons) values('${u1}', (now() at time zone 'Africa/Cairo')::date - ${n}, 1)`);
await back(1); await back(2);
ok((await today(u1)).streak === 3, 'three days in a row make a 3-day streak');
await db.query(`delete from app.daily_activity where user_id='${u1}' and day=(now() at time zone 'Africa/Cairo')::date`);
ok((await today(u1)).streak === 2, 'today still open: yesterday keeps the streak alive');
await db.query(`delete from app.daily_activity where user_id='${u1}' and day=(now() at time zone 'Africa/Cairo')::date - 1`);
td = await today(u1);
ok(td.streak === 0, 'one missed day breaks the streak (freeze is paid-only since 3 Dec, no free weekly freeze)');
await db.query(`delete from app.daily_activity where user_id='${u1}' and day=(now() at time zone 'Africa/Cairo')::date - 2`);
td = await today(u1);
ok(td.streak === 0 && td.done === 0, 'another missed day still leaves the streak broken');
ok((await today(u2)).streak === 0, 'another student has their own empty record');

process.exit(t.done('t004'));
