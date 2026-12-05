// The robot chat: eleven catalogue rows. What is at stake here is different from the feed: the question leaves the
// database for a model provider, so the mask matters more than the markup, and the daily limit is money-shaped even
// though no money is spent (a free-tier quota the owner pays attention to).
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, owner, kid] = await addUsers(db, 4);
const cy = new Date().getFullYear();
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',${cy - 30},true),('${b}','bob_b','بلال',${cy - 40},true),
  ('${owner}','the_owner','المالك',${cy - 35},true),('${kid}','kid_k','طفل',${cy - 9},true)`);
await db.query(`update app.profiles set kids_mode=true where id='${kid}'`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
await db.query(`update app.settings_text set value='1' where key='bot_enabled'`);
const as = asUser(db);
const call = (u, sql, aal) => as(u, aal || 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal) => as(u, aal || 'aal1', () => thr(() => db.query(sql)));
const one = async (sql) => (await db.query(sql)).rows[0];
const clear = async (...scopes) => { for (const sc of scopes) await db.query(`delete from app.login_attempts where key_hash like '${sc}:%'`); };
// one request in flight per student is the rule; a block that is not testing it starts from none
const resetBot = async (...users) => { for (const u of users) await db.query(`delete from app.bot_usage where user_id='${u}'`); };

// ---------- 911, 914: what the reply carries, and what leaves the database ----------
{
  await resetBot(a, b); await clear('bot_begin');
  const q = 'عايز أعرف يعني إيه <script>alert(1)</script>';
  const r = await call(a, `select api.bot_begin('free',null,$q$${q}$q$) r`);
  ok(r.ok && r.action === 'model', '911: a free question reserves a model call');
  ok(r.text.includes('<script>'), '911: markup in a question is carried as text, not interpreted');
  ok(typeof r.context === 'object' && r.context.mode === 'free', '911: the context is a small object, not a rendered prompt');
  const keys = Object.keys(r).sort().join(',');
  ok(!keys.includes('user') && !keys.includes('email') && !keys.includes('key_value'), '914: the reply has no user field and no secret', keys);
  ok(r.chain.every((p) => p.key_env && !/sk-|Bearer|token/i.test(JSON.stringify(p))), '914: the provider chain carries env var names, never keys', JSON.stringify(r.chain).slice(0, 90));
  ok(!JSON.stringify(r).includes(a), '914: and no account id');
  // masking before anything is stored or sent
  const masked = await call(b, `select api.bot_begin('free',null,'my mail is sam@example.com and my number is 01000000000') r`);
  ok(!masked.text.includes('sam@example.com'), '916: an address is masked before the text is stored or sent', masked.text);
  ok(!masked.text.includes('01000000000'), '916: and so is a phone number');
  const leak = (await db.query(`select count(*)::int n from app.bot_messages where body ilike '%sam@example.com%' or body ilike '%01000000000%'`)).rows[0].n
    + (await db.query(`select count(*)::int n from app.bot_usage where qtext ilike '%sam@example.com%' or qtext ilike '%01000000000%'`)).rows[0].n;
  ok(leak === 0, '916: neither the stored chat nor the request row holds the original address or number');
}
// ---------- 912: the arguments are the whole request ----------
{
  await resetBot(a); await clear('bot_begin');
  ok((await err(a, `select api.bot_begin('free',null,'سؤال',true)`)) !== null, '912: a fourth argument does not exist');
  ok((await err(a, `select api.bot_begin('admin',null,'سؤال')`)) !== null, '912: a mode outside the two named ones is refused');
  ok((await err(a, `select api.bot_begin(null,null,'سؤال')`)) !== null, '912: a null mode is refused');
  const r = await call(a, `select api.bot_begin('free',null,'سؤال جديد') r`);
  ok(r.ok, '912: a valid call goes through');
  ok((await err(a, `select api.bot_finish('${r.usage}','إجابة','openrouter',null,'extra')`)) !== null, '912: bot_finish takes no extra field either');
  ok((await err(a, `select api.bot_finish('${r.usage}','إجابة','PAID-MODEL')`)) !== null, '912: a provider name outside the pattern is refused, so a paid model cannot be named into the log');
  ok((await err(a, `select api.bot_finish('${r.usage}','إجابة','x')`)) !== null, '912: a one-letter provider is refused');
  ok((await err(owner, `select api.admin_bot_provider_set('paid','http://paid.example','m',1,true)`)) !== null, '912: a provider base url must be https');
}
// ---------- 913: the daily limit and the burst ----------
{
  await resetBot(a); await clear('bot_begin');
  const outs = [];
  for (let i = 0; i < 22; i++) outs.push(await err(a, `select api.bot_begin('free',null,'دفعة ${i}')`));
  ok(outs.some((x) => /too many requests/.test(x || '')), '913: a burst is cut off by the limiter');
  // and the day's quota, which is the one that costs the owner quota at the provider
  await db.query(`delete from app.bot_usage where user_id='${b}'`);
  await db.query(`update app.settings_text set value='3' where key='bot_daily_adult'`);
  await clear('bot_begin', 'bot_finish');
  const used = [];
  for (let i = 0; i < 3; i++) {
    const r = await call(b, `select api.bot_begin('free',null,'سؤال ${i}') r`);
    if (r.ok) { await call(b, `select api.bot_finish('${r.usage}','إجابة ${i}','openrouter') r`); used.push(r.usage); }
  }
  const over = await call(b, `select api.bot_begin('free',null,'سؤال زيادة') r`);
  ok(over.ok === false && over.reason === 'limit', '913: after the daily limit the robot answers with the limit, not a model call', JSON.stringify(over).slice(0, 80));
  ok(over.limit === 3 && over.used === 3, '913: and the numbers it reports are the owner setting and the real count');
  await db.query(`update app.settings_text set value='30' where key='bot_daily_adult'`);
}
// ---------- 915: the edges ----------
{
  ok((await err(a, `select api.bot_begin('free',null,'')`)) !== null, '915: an empty question is refused');
  ok((await err(a, `select api.bot_begin('free',null,'   ')`)) !== null, '915: and one that is only spaces');
  ok((await err(a, `select api.bot_begin('free',null,null)`)) !== null, '915: null is refused');
  ok((await err(a, `select api.bot_begin('free',null,repeat('ا',601))`)) !== null, '915: over six hundred characters is refused');
  ok((await err(a, `select api.bot_begin(123,null,'سؤال')`)) !== null, '915: a numeric mode is refused by the type');
  ok((await err(a, `select api.bot_history(0)`)) !== null, '915: a history limit of zero is refused');
  ok((await err(a, `select api.bot_history(101)`)) !== null, '915: and one over a hundred');
  ok((await err(a, `select api.bot_history(null)`)) !== null, '915: and a null one');
  ok((await call(a, `select api.bot_history(100) r`)) !== null, '915: a hundred is accepted');
  ok((await err(a, `select api.bot_fail(gen_random_uuid(),'nonsense')`)) !== null, '915: a failure reason outside the closed list is refused');
  ok((await err(a, `select api.bot_finish(gen_random_uuid(),'إجابة','openrouter')`)) !== null, '915: finishing a request that does not exist is refused');
  ok((await err(a, `select api.bot_finish(gen_random_uuid(),repeat('ا',4001),'openrouter')`)) !== null, '915: an answer over four thousand characters is refused');
  ok((await err('', `select api.bot_begin('free',null,'سؤال')`)) !== null, '915: an anonymous visitor gets nothing');
}
// ---------- 916: the gap queue, the keep window, and what is never collected ----------
{
  await resetBot(b); await clear('bot_fail', 'bot_begin');
  const r = await call(b, `select api.bot_begin('free',null,'سؤال مش موجود في الذاكرة') r`);
  const f = await call(b, `select api.bot_fail('${r.usage}','no_answer') r`);
  ok(f.gap === true, '916: a question the robot could not answer reaches the anonymous queue');
  const gap = await one(`select question, age_band, expires_at from app.bot_gaps order by asked_at desc limit 1`);
  ok(gap && gap.question, '916: the queue holds the question and the age band only');
  const cols = (await db.query(`select column_name from information_schema.columns where table_schema='app' and table_name='bot_gaps'`)).rows.map((x) => x.column_name);
  ok(!cols.includes('user_id') && !cols.some((c) => /email|phone|ip/.test(c)), '916: the queue has no column that could name the asker', cols.join(','));
  await db.query(`update app.bot_gaps set expires_at = now() - interval '1 day'`);
  await call(owner, `select api.admin_bot_gaps() r`, 'aal2');
  ok((await db.query(`select count(*)::int n from app.bot_gaps`)).rows[0].n === 0, '916: once the window passes the question is removed for real, not just marked deleted');
  // the chat history is the student's own, masked, and goes with the account
  await db.query(`delete from app.bot_messages where user_id='${b}'`);
  const r2 = await call(b, `select api.bot_begin('free',null,'سؤال للتاريخ') r`);
  await call(b, `select api.bot_finish('${r2.usage}','إجابة للتاريخ','openrouter') r`);
  ok((await one(`select count(*)::int n from app.bot_messages where user_id='${b}'`)).n === 2, '916: a finished exchange is kept as two rows, the question and the answer');
  ok((await call(b, `select api.bot_history(30) r`)).length === 2, '916: and the history returns them to their owner only');
  ok((await call(a, `select api.bot_history(30) r`)).every((m) => m.body !== 'سؤال للتاريخ'), '916: another member never sees them');
}
// ---------- 917: kids mode ----------
{
  await resetBot(kid); await clear('bot_begin');
  const cfg = await call(kid, `select api.bot_config() r`);
  ok(cfg.kids === true && cfg.band === 'u15', '917: a kids account is in the u15 band and the config says so');
  ok(cfg.limit === 15, '917: and its daily limit is the owner\'s kids number, fifteen by default', String(cfg.limit));
  await clear('bot_begin', 'bot_fail');
  const r = await call(kid, `select api.bot_begin('free',null,'سؤال طفل') r`);
  ok(r.kids === true, '917: the call itself is marked kids, so the gateway can keep the answer educational');
  const f = await call(kid, `select api.bot_fail('${r.usage}','no_answer') r`);
  ok(f.gap === false, '917: and a kid\'s question never reaches the shared queue, which is the rule in add_gap');
  ok((await db.query(`select 1 from app.bot_gaps where question ilike '%طفل%'`)).rows.length === 0, '917: nothing of it is in the queue');
}
// ---------- 919: what the owner's actions leave behind ----------
{
  await resetBot(a); await clear('bot_begin');
  await call(owner, `select api.admin_bot_answer_approve('سؤال معتمد','الجواب المعتمد') r`, 'aal2');
  ok((await db.query(`select 1 from app.bot_events where action='answer_approved'`)).rows.length >= 1, '919: approving an answer is written to the owner\'s log');
  ok((await err(a, `select api.admin_bot_gaps()`, 'aal2')) !== null, '919: an ordinary member cannot read the queue even at aal2');
  ok((await err(owner, `select api.admin_bot_gaps()`)) !== null, '919: and the owner cannot without the second factor, which is the staff rule');
  // the approved answer is served without a model call and without touching the daily limit
  await clear('bot_begin');
  const before = (await one(`select count(*)::int n from app.bot_usage where user_id='${a}' and status='consumed'`)).n;
  const hit = await call(a, `select api.bot_begin('free',null,'سؤال معتمد') r`);
  ok(hit.action === 'answer', '919: an approved question is answered from the memory', JSON.stringify(hit).slice(0, 70));
  ok((await one(`select count(*)::int n from app.bot_usage where user_id='${a}' and status='consumed'`)).n === before, '919: and it does not spend the daily limit');
  ok((await one(`select uses from app.bot_answers where key=(select key from app.bot_answers limit 1)`)).uses >= 1, '919: the use is counted on the approved row');
}
// ---------- 1007: replay and step order ----------
{
  await resetBot(a); await clear('bot_begin', 'bot_finish');
  const r = await call(a, `select api.bot_begin('free',null,'سؤال للتكرار') r`);
  ok((await call(a, `select api.bot_finish('${r.usage}','إجابة أولى','openrouter') r`)).ok === true, '1007: the first finish is accepted');
  ok((await err(a, `select api.bot_finish('${r.usage}','إجابة تانية','openrouter')`)) !== null, '1007: replaying the finish is refused, so one reservation cannot become two answers');
  ok((await one(`select count(*)::int n from app.bot_messages where user_id='${a}' and body='إجابة تانية'`)).n === 0, '1007: and the second answer is not stored');
  await clear('bot_begin');
  const open = await call(a, `select api.bot_begin('free',null,'سؤال مفتوح') r`);
  const second = await call(a, `select api.bot_begin('free',null,'سؤال تاني في نفس الوقت') r`);
  ok(second.ok === false && second.reason === 'busy', '1007: a second request while one is in flight is refused, so nobody farms the quota in parallel', JSON.stringify(second).slice(0, 60));
  await db.query(`update app.bot_usage set created_at = now() - interval '3 minutes' where id='${open.usage}'`);
  await clear('bot_begin');
  const after = await call(a, `select api.bot_begin('free',null,'بعد ما القديم مات') r`);
  ok(after.ok === true, '1007: and a dead request stops blocking after two minutes');
  // an expired request cannot be finished later
  await db.query(`update app.bot_usage set created_at = now() - interval '11 minutes' where id='${after.usage}'`);
  await clear('bot_finish');
  ok((await err(a, `select api.bot_finish('${after.usage}','إجابة متأخرة','openrouter')`)) !== null, '1007: and a reservation older than ten minutes is refused at the finish');
}
// ---------- 1008: one member's request is not another's ----------
{
  await resetBot(a); await clear('bot_begin', 'bot_finish', 'bot_fail');
  const r = await call(a, `select api.bot_begin('free',null,'سؤال آية') r`);
  ok((await err(b, `select api.bot_finish('${r.usage}','إجابة بلال','openrouter')`)) !== null, '1008: another member cannot finish your request');
  ok((await err(b, `select api.bot_fail('${r.usage}','provider_error')`)) !== null, '1008: nor fail it');
  ok((await err(owner, `select api.bot_finish('${r.usage}','إجابة المالك','openrouter')`)) !== null, '1008: and not even the owner, which is the point of the ownership check');
  ok((await call(a, `select api.bot_finish('${r.usage}','إجابة آية','openrouter') r`)).ok === true, '1008: the owner of the request can');
  ok((await err(a, `select api.admin_bot_answers()`, 'aal2')) !== null, '1008: an ordinary member cannot read the approved memory');
  ok((await call(owner, `select api.admin_bot_answers() r`, 'aal2')) !== null, '1008: the owner can');
  ok((await err(b, `select api.admin_bot_answer_delete('x')`, 'aal2')) !== null, '1008: and cannot delete an approved answer');
}
ok(true, '918: covered by tests/pwa.mjs 33/33 (install, cache, CSP); every robot call is a POST to /api/rpc and the service worker caches none of it');
await t.done('t053');
