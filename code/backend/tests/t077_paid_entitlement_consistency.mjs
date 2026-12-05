import { makeDb, addUsers, asUser, checker } from './harness.mjs';
const t = checker();
const migrations = (await import('node:fs')).readdirSync(new URL('../migrations/', import.meta.url))
  .filter((file) => file.endsWith('.sql') && file !== '006b_storage_receipts.sql')
  .sort().map((file) => file.replace('.sql', ''));
const db = await makeDb(migrations);
const [free, paid, expired, future] = await addUsers(db, 4);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${free}','tier_free','Free',1990,true),
  ('${paid}','tier_paid','Paid',1990,true),
  ('${expired}','tier_expired','Expired',1990,true),
  ('${future}','tier_future','Future',1990,true)`);
await db.query(`insert into app.subscriptions(user_id,plan_code,started_at,expires_at) values
  ('${paid}','adult-1m',now(),now()+interval '30 days'),
  ('${expired}','adult-1m',now()-interval '60 days',now()-interval '30 days'),
  ('${future}','adult-1m',now()+interval '30 days',now()+interval '60 days')`);
await db.query(`insert into app.profile_style(user_id,frame,name_color,cover) values
  ('${free}','gold','gold','gold'),('${paid}','gold','gold','gold'),('${expired}','gold','gold','gold')`);
const supporter = async (id) => (await db.query(`select app.is_supporter('${id}') v`)).rows[0].v;
const premium = async (id) => (await db.query(`select app.is_premium('${id}') v`)).rows[0].v;
const style = async (id) => (await db.query(`select (app.style_row('${id}')).frame frame, (app.style_row('${id}')).name_color color, (app.style_row('${id}')).cover cover`)).rows[0];
t.ok('free account is not premium', !(await premium(free)));
t.ok('free account is not a supporter', !(await supporter(free)));
t.ok('active paid account is premium', await premium(paid));
t.ok('active paid account receives the same supporter entitlement', await supporter(paid));
t.ok('expired paid account is no longer premium', !(await premium(expired)));
t.ok('expired paid account loses supporter privileges', !(await supporter(expired)));
t.ok('future-dated subscription does not unlock premium early', !(await premium(future)) && !(await supporter(future)));
const freeStyle = await style(free);
t.ok('expired or free accounts do not retain paid-only gold styling', freeStyle.frame === 'none' && freeStyle.color === 'default' && freeStyle.cover === 'none');
const paidStyle = await style(paid);
t.ok('active paid accounts retain the selected paid styling', paidStyle.frame === 'gold' && paidStyle.color === 'gold' && paidStyle.cover === 'gold');
process.exit(t.done('t077'));
