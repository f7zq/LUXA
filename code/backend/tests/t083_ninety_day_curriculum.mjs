import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker();
const files = (await import('node:fs')).readdirSync(new URL('../migrations/', import.meta.url))
  .filter((file) => file.endsWith('.sql') && file !== '006b_storage_receipts.sql')
  .sort().map((file) => file.replace('.sql', ''));
const db = await makeDb(files);
const [owner, member] = await addUsers(db, 2);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
const as = asUser(db);
const inactive = await as(member, 'aal1', () => db.query(`select api.curriculum_today() r`));
t.ok('90-day curriculum stays inactive until owner publishes a mapped plan', inactive.rows[0].r.active === false);
const ids = (await db.query(`select activity_id from app.learn_path order by app.level_ord(level),path_order limit 450`)).rows.map((r) => r.activity_id);
t.ok('test fixture has 450 distinct learning activities', ids.length === 450 && new Set(ids).size === 450);
await as(owner, 'aal2', async () => {
  for (let day = 1; day <= 90; day += 1) {
    const batch = ids.slice((day - 1) * 5, day * 5).map((id) => `'${id.replaceAll("'", "''")}'`).join(',');
    await db.query(`select api.admin_curriculum_day_set(${day},array[${batch}]::text[])`);
  }
  await db.query(`select api.admin_curriculum_publish(true)`);
});
const day1 = ids.slice(0, 5);
const day2 = ids.slice(5, 10);
await db.query(`insert into app.learn_state(user_id,level) values('${member}','B2') on conflict(user_id) do update set level='B2'`);
await db.query(`insert into app.unit_passed(user_id,level,unit,score) select '${member}',level,unit,100 from (select distinct level,unit from app.learn_path) u on conflict do nothing`);
const firstToday = await as(member, 'aal1', () => db.query(`select api.curriculum_today() r`));
t.ok('first enrolment starts on day one', firstToday.rows[0].r.day === 1 && firstToday.rows[0].r.available === true);
await db.query(`insert into app.learn_progress(user_id,activity_id,done_at,last_score) select '${member}',x,now(),100 from unnest(array[${day1.map((x) => `'${x}'`).join(',')}]) x`);
await as(member, 'aal1', async () => {
  t.ok('future day activity is blocked by the server API', await thr(() => db.query(`select api.learn_open('${day2[0]}')`)) !== null);
  const session = (await db.query(`select api.curriculum_day_start() r`)).rows[0].r;
  const sid = session.session;
  t.ok('generic test submission cannot bypass the daily assessment gate', await thr(() => db.query(`select api.test_submit('${sid}','{}'::jsonb)`)) !== null);
  const answers = (await db.query(`select coalesce(jsonb_object_agg(q->>'id',q->>'answer'),'{}'::jsonb) a from app.test_sessions s cross join lateral jsonb_array_elements(s.questions) q where s.id='${sid}'`)).rows[0].a;
  delete answers[Object.keys(answers)[0]];
  const result = (await db.query(`select api.curriculum_day_submit('${sid}','${JSON.stringify(answers).replaceAll("'", "''")}'::jsonb) r`)).rows[0].r;
  t.ok('day assessment is scored by the server and an 80% result passes', result.passed === true && result.score >= 80);
  const after = (await db.query(`select api.curriculum_today() r`)).rows[0].r;
  t.ok('late-completion hold prevents the next day opening before the next Cairo midnight', after.day === 2 && after.available === false);
  await db.query(`update app.curriculum_day_progress set passed_at=now()-interval '1 day' where user_id='${member}' and day_no=1`);
  await db.query(`update app.curriculum_enrollment set started_on=(now() at time zone 'Africa/Cairo')::date-1 where user_id='${member}'`);
  const next = (await db.query(`select api.curriculum_today() r`)).rows[0].r;
  t.ok('the next day becomes available after the following Cairo date begins', next.day === 2 && next.available === true);
});
const memberAdmin = await as(member, 'aal2', () => thr(() => db.query(`select api.admin_curriculum_publish(false)`)));
t.ok('members cannot change curriculum publication', memberAdmin !== null);
const ownerDisable = await as(owner, 'aal2', () => thr(() => db.query(`select api.admin_curriculum_publish(false)`)));
t.ok('published curriculum cannot be disabled after learners have enrolled', ownerDisable !== null);
const ownerEdit = await as(owner, 'aal2', () => thr(() => db.query(`select api.admin_curriculum_day_set(1,array['${day1[0]}']::text[])`)));
t.ok('curriculum mapping freezes after learner enrolment', ownerEdit !== null);
process.exit(t.done('t083'));
