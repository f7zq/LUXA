import { makeDb, checker } from './harness.mjs';
const t = checker();
const all = (await import('node:fs')).readdirSync(new URL('../migrations/', import.meta.url))
  .filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort().map((f) => f.replace('.sql', ''));
const db = await makeDb(all);

const counts = (await db.query(`select
  (select count(*)::int from app.learn_content where level='Foundation') as content,
  (select count(*)::int from app.learn_path where level='Foundation') as path,
  (select count(distinct path_order)::int from app.learn_path where level='Foundation') as ordered`)).rows[0];
t.ok('Foundation contains 24 lessons with matching, unique path positions', counts.content === 24 && counts.path === 24 && counts.ordered === 24);

const units = (await db.query(`select array_agg(distinct unit order by unit) as units from app.learn_path where level='Foundation'`)).rows[0].units;
t.ok('Foundation expansion is divided into small units through Unit 16', units.length === 16 && units.includes('Unit 16'));

const unit11 = (await db.query(`select array_agg(distinct item_id order by item_id) as items from app.question_pool('Foundation','Unit 11',null)`)).rows[0].items;
t.ok('unit tests include mandatory Foundation lessons but exclude the optional reference lesson', unit11.includes('f12') && unit11.includes('f13') && !unit11.includes('f11'));

const bilingual = (await db.query(`select app.build_question('f12',null,1,false) as q`)).rows[0].q;
t.ok('Foundation questions return an Arabic support line for Arabic learners', typeof bilingual.q_ar === 'string' && bilingual.q_ar.length > 0);

const finalPath = (await db.query(`select requires from app.learn_path where activity_id='f24'`)).rows[0].requires;
t.ok('the final Foundation lesson follows the previous lesson in sequence', finalPath === 'f23');

process.exit(t.done('t080'));
