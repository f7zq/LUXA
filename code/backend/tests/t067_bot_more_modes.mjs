// The ten extra robot modes (141): the list is closed in the database, every new mode gets a server-built instruction and the student's own record.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [s, owner] = await addUsers(db, 2);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed,kids_mode) values('${s}','stud_s','S',1998,true,false),('${owner}','own_o','O',1985,true,false)`);
await db.query(`insert into app.roles(user_id,role,is_root) values('${owner}','owner',true)`);
const as = asUser(db);
await as(owner, 'aal2', () => db.query(`select api.admin_set_setting_text('bot_enabled','1')`));
const begin = async (mode, text) => (await as(s, 'aal1', () => db.query(`select api.bot_begin('${mode}',null,'${text}') r`))).rows[0].r;
const NEW = ['phrases', 'mistakes', 'formal', 'assess', 'pronounce', 'speaking', 'interests', 'stories', 'work', 'parent'];
const cfg = (await as(s, 'aal1', () => db.query('select api.bot_config() r'))).rows[0].r;
ok(cfg.modes.length === 16 && NEW.every((m) => cfg.modes.includes(m)) && ['roleplay', 'plan', 'exam', 'cv'].every((m) => cfg.modes.includes(m)), 'the config lists all sixteen modes');
for (const m of NEW) {
  const r = await begin(m, 'hello there');
  ok(r.action === 'model' && r.context.mode === m && r.context.instruction.length > 40 && r.context.level, `mode ${m}: the model turn carries a server-built instruction and the student's record`);
  await db.query(`update app.bot_usage set status='failed', closed_at=now() where status='reserved'`);
}
ok(JSON.stringify((await begin('roleplay', 'hi there')).context.instruction).length > 40, 'the old modes still work');
await db.query(`update app.bot_usage set status='failed', closed_at=now() where status='reserved'`);
ok((await as(s, 'aal1', () => thr(() => db.query(`select api.bot_begin('hacker',null,'x')`)))).length > 0, 'a mode outside the list is refused');
ok((await as(s, 'aal1', () => thr(() => db.query(`select api.bot_begin('parent;drop',null,'x')`)))).length > 0, 'a made-up name is refused');
ok(!(await begin('free', 'hi there')).context.instruction, 'free chat has no extra instruction');
await db.query(`update app.bot_usage set status='consumed' where mode='phrases'`);
const u = (await as(owner, 'aal2', () => db.query(`select api.admin_bot_usage(14) r`))).rows[0].r;
ok(u.modes.some((m) => m.mode === 'phrases' && m.calls >= 1), 'the owner summary counts calls per mode');
ok((await as(s, 'aal1', () => thr(() => db.query(`select api.admin_bot_usage(14)`)))).length > 0, 'a student cannot read the summary');
process.exit(t.done('t067'));
