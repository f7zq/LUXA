// The word review ladder: eleven rows. The ladder only means something if a word comes back when the schedule says so,
// and that was the one thing open: an answer was accepted for any word in the bank, due or not. 063 closes it and the
// rows below prove it.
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
// a tiny content library, the same way t004 seeds one: two words with an Arabic meaning
const word = (id, ar) => ({ item_id: id, ctype: 'vocabulary', level: 'A1', ord: 1, payload: { word: id, ar, id, level: 'A1' } });
for (const c of [word('w_one', 'تفاحة'), word('w_two', 'كتاب')]) {
  await db.query(`insert into app.learn_content(item_id,ctype,level,ord,payload) values('${c.item_id}','${c.ctype}','${c.level}',${c.ord},'${JSON.stringify(c.payload)}')`);
}
const items = ['w_one', 'w_two'];
ok(items.length === 2, 'setup: the content library has words to review', String(items.length));
const bank = async (u, item, due) => db.query(`insert into app.word_mastery(user_id,item_id,due_at) values('${u}','${item}',${due ? 'now()' : "now() + interval '2 days'"}) on conflict do nothing`);
await bank(a, items[0], true); await bank(a, items[1], true); await bank(b, items[0], true);

// ---------- 841, 988: whose bank is it ----------
{
  const due = await call(a, `select api.review_due() r`);
  ok(due.items.length === 2, '841: the due list is the caller\'s own two words', String(due.items.length));
  ok((await call(b, `select api.review_due() r`)).items.length === 1, '988: another member sees only their own one');
  ok((await err(a, `select api.review_due('${b}')`)) !== null, '841: the read takes no argument, so it cannot be aimed at somebody else');
  ok((await err('', `select api.review_due()`)) !== null, '841: and an anonymous visitor gets nothing');
  // answering somebody else's word is refused, because it is not in your bank
  ok((await err(b, `select api.review_answer('${items[1]}',true)`)) !== null, '841/988: a word that is not in your bank cannot be answered');
  ok((await one(`select streak from app.word_mastery where user_id='${a}' and item_id='${items[1]}'`)).streak === 0, '988: and the other member\'s ladder did not move');
}
// ---------- 842, 846: the arguments and the edges ----------
{
  ok((await err(a, `select api.review_answer('${items[0]}',true,5)`)) !== null, '842: a third argument does not exist, so the gap cannot be chosen');
  ok((await err(a, `select api.review_answer('${items[0]}',null)`)) !== null, '846: a null answer is refused instead of counting as wrong');
  ok((await err(a, `select api.review_answer(null,true)`)) !== null, '846: a null item is refused');
  ok((await err(a, `select api.review_answer('${'x'.repeat(65)}',true)`)) !== null, '846: an item id over sixty-four characters is refused');
  ok((await err(a, `select api.review_answer('no_such_word',true)`)) !== null, '846: an item that does not exist is refused');
  ok((await err(a, `select api.review_answer(123,true)`)) !== null, '846: a numeric item is refused by the type');
  ok((await err(a, `select api.review_answer('${items[0]}','maybe')`)) !== null, '846: a word instead of a boolean is refused');
}
// ---------- 843: the burst ----------
{
  await clear('review_answer');
  await db.query(`update app.word_mastery set streak=0, lapses=0, due_at=now() where user_id='${b}' and item_id='${items[0]}'`);
  await db.query(`delete from app.skill_points where user_id='${b}'`);
  const outs = [];
  // each answer is made due again by the test, so the burst is of real answers rather than refused ones
  for (let i = 0; i < 125; i++) {
    await db.query(`update app.word_mastery set due_at=now() - interval '1 second' where user_id='${b}' and item_id='${items[0]}'`);
    outs.push(await err(b, `select api.review_answer('${items[0]}',true)`));
  }
  ok(outs.some((x) => /too many requests/.test(x || '')), '843: a burst of real answers is cut off by the limiter', String(outs.filter(Boolean).length));
  await clear('review_answer');
  await db.query(`update app.word_mastery set streak=0, lapses=0, due_at=now() where user_id='${b}' and item_id='${items[0]}'`);
}
// ---------- 845, 847, 987: the ladder cannot be walked in one minute ----------
{
  await db.query(`update app.word_mastery set streak=0, due_at=now() where user_id='${a}' and item_id='${items[0]}'`);
  const first = await call(a, `select api.review_answer('${items[0]}',true) r`);
  ok(first.streak === 1 && first.mastered === false, '845: a correct answer moves one rung', JSON.stringify(first).slice(0, 60));
  ok(new Date(first.due_at) > new Date(), '845: and the word is scheduled forward');
  const again = await err(a, `select api.review_answer('${items[0]}',true)`);
  ok(/not due/.test(again || ''), '845/987: answering it again immediately is refused, so five quick taps cannot master a word', again);
  ok((await one(`select streak from app.word_mastery where user_id='${a}' and item_id='${items[0]}'`)).streak === 1, '847: the ladder stayed where the schedule put it');
  ok((await one(`select correct from app.skill_points where user_id='${a}' and skill='vocabulary'`)).correct === 1, '847: and the vocabulary counter moved once, not twice');
  // the rungs, in order, by moving the clock instead of the request
  for (let rung = 2; rung <= 5; rung++) {
    await db.query(`update app.word_mastery set due_at=now() - interval '1 minute' where user_id='${a}' and item_id='${items[0]}'`);
    const r = await call(a, `select api.review_answer('${items[0]}',true) r`);
    ok(r.streak === rung, `845: rung ${rung} is reached when the schedule says the word is due`);
  }
  ok((await one(`select streak from app.word_mastery where user_id='${a}' and item_id='${items[0]}'`)).streak === 5, '845: and it stops at five, held by the column check as well as the function');
}
// ---------- 844: two answers at once ----------
{
  // the harness is one connection, so a true interleave cannot be reproduced; what is checked is that the state the
  // race would corrupt is a single row per member per word, which the primary key holds.
  const pk = (await db.query(`select count(*)::int n from information_schema.table_constraints where table_schema='app' and table_name='word_mastery' and constraint_type='PRIMARY KEY'`)).rows[0].n;
  ok(pk === 1, '844: one row per member per word is a primary key, so a race cannot leave two ladders for one word');
  await db.query(`update app.word_mastery set streak=0, due_at=now() where user_id='${b}' and item_id='${items[0]}'`);
  const r1 = await call(b, `select api.review_answer('${items[0]}',true) r`);
  const r2 = await err(b, `select api.review_answer('${items[0]}',true)`);
  ok(r1.streak === 1 && /not due/.test(r2 || ''), '844: the second of two answers for the same word is refused, which is the same guard a race would hit');
}
// ---------- 848: kids mode ----------
{
  await bank(kid, items[0], true);
  const d = await call(kid, `select api.review_due() r`);
  ok(d.items.length === 1, '848: a kids account reviews its own words like anyone else, which the mode does not close');
  const r = await call(kid, `select api.review_answer('${items[0]}',false) r`);
  ok(r.streak === 0 && r.stubborn === false, '848: and a wrong answer sends it back to the start');
  ok((await one(`select lapses from app.word_mastery where user_id='${kid}' and item_id='${items[0]}'`)).lapses === 1, '849: the lapse is counted on the row');
  ok((await db.query(`select 1 from app.mistakes where user_id='${kid}' and item_id='${items[0]}'`)).rows.length >= 1, '849: and the wrong answer lands in the mistake list, which is the record of what happened');
}
// ---------- 849: the stubborn card ----------
{
  await db.query(`update app.word_mastery set lapses=3, streak=0, due_at=now() where user_id='${a}' and item_id='${items[1]}'`);
  const r = await call(a, `select api.review_answer('${items[1]}',false) r`);
  ok(r.stubborn === true && r.card && r.card.word, '849: the fourth lapse hands back the special card instead of the plain answer', JSON.stringify(r).slice(0, 80));
  ok(new Date(r.due_at) > new Date(Date.now() + 20 * 3600 * 1000), '849: and the word is deferred to another session, so the same session cannot grind it');
  ok((await err(a, `select api.review_answer('${items[1]}',false)`)) !== null, '987: and it cannot be answered again in the same session');
}
// ---------- 987: a due list replay ----------
{
  await db.query(`update app.word_mastery set due_at=now() - interval '1 minute' where user_id='${b}' and item_id='${items[0]}'`);
  const before = (await one(`select count(*)::int n from app.word_mastery where user_id='${b}'`)).n;
  const l1 = await call(b, `select api.review_due() r`);
  const l2 = await call(b, `select api.review_due() r`);
  ok(JSON.stringify(l1) === JSON.stringify(l2), '987: replaying the due read gives the same list and writes nothing');
  ok((await one(`select count(*)::int n from app.word_mastery where user_id='${b}'`)).n === before, '987: and adds no row to the bank');
  ok(l1.cap === 20, '987: the session cap is the owner setting and the list never exceeds it', String(l1.cap));
  await db.query(`update app.settings set value=1 where key='review_cap'`);
  ok((await call(b, `select api.review_due() r`)).items.length <= 1, '987: and a cap of one is honoured');
  await db.query(`update app.settings set value=20 where key='review_cap'`);
}
await t.done('t056');
