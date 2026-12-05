import {makeDb,addUsers,asUser,thr,checker} from './harness.mjs';
const t=checker(),ok=(c,m)=>t.ok(m,c);
const db=await makeDb(['001_accounts','002_security']);ok(true,'001+002 run twice (idempotent)');
const ids=await addUsers(db,4);
const as=asUser(db);
await db.query(`insert into app.roles(user_id,role,is_root) values('${ids[0]}','owner',true)`);
await db.query(`insert into app.roles(user_id,role) values('${ids[1]}','moderator'),('${ids[2]}','user')`);
// sessions
const [s1,s2]=[(await db.query(`insert into auth.sessions(user_id) values('${ids[2]}') returning id`)).rows[0].id,(await db.query(`insert into auth.sessions(user_id) values('${ids[3]}') returning id`)).rows[0].id];
ok((await as(ids[2],'aal1',()=>db.query('select * from api.list_sessions()'))).rows.length===1,'list_sessions shows only own sessions');
await as(ids[2],'aal1',()=>db.query(`select api.revoke_session('${s2}')`));
ok((await db.query(`select 1 from auth.sessions where id='${s2}'`)).rows.length===1,"cannot revoke someone else's session");
await as(ids[2],'aal1',()=>db.query(`select api.revoke_session('${s1}')`));
ok((await db.query(`select 1 from auth.sessions where id='${s1}'`)).rows.length===0,'revoke own session');
// aal2 enforcement
ok(await as(ids[0],'aal1',()=>thr(()=>db.query(`select api.admin_grant_role('${ids[2]}','admin')`))),'owner without aal2 cannot grant');
await as(ids[0],'aal2',()=>db.query(`select api.admin_grant_role('${ids[2]}','admin')`));ok(true,'owner with aal2 can grant');
ok(await as(ids[1],'aal2',()=>thr(()=>db.query(`select api.admin_grant_role('${ids[3]}','admin')`))),'non-owner cannot grant role');
ok(await as(ids[0],'aal2',()=>thr(()=>db.query(`select api.admin_grant_role('${ids[3]}','owner')`))),'owner role not grantable');
ok(await as(ids[1],'aal1',()=>thr(()=>db.query(`select api.generate_recovery_codes()`))),'moderator without aal2 cannot make recovery codes');
ok(await as(ids[1],'aal1',()=>thr(()=>db.query(`select api.admin_block_device('abcdefabcdefabcdef')`))),'moderator cannot block devices (admin only)');
ok(await as(ids[3],'aal1',()=>thr(()=>db.query(`select api.admin_block_device('abcdefabcdefabcdef')`))),'plain user cannot block devices');
// recovery codes
const codes=(await as(ids[1],'aal2',()=>db.query(`select api.generate_recovery_codes() c`))).rows[0].c;
ok(codes.length===10,'10 recovery codes generated');
ok((await db.query(`select count(*) n from app.recovery_codes where code_hash=any($1)`,[codes])).rows[0].n==0,'codes stored hashed, not plain');
ok((await as(ids[1],'aal2',()=>db.query(`select api.use_recovery_code('${codes[0]}') r`))).rows[0].r===true,'valid code accepted');
ok((await as(ids[1],'aal2',()=>db.query(`select api.use_recovery_code('${codes[0]}') r`))).rows[0].r===false,'used code rejected');
ok((await as(ids[1],'aal2',()=>db.query(`select api.recovery_codes_left() n`))).rows[0].n==9,'9 codes left');
let lim=null;await as(ids[1],'aal2',async()=>{for(let i=0;i<8;i++){const e=await thr(()=>db.query(`select api.use_recovery_code('wrongwrong')`));if(e)lim=e}});ok(lim,'recovery code guessing rate limited');
// devices
await as(ids[2],'aal1',()=>db.query(`select api.register_device('abcdefabcdefabcdef')`));
ok((await as(ids[3],'aal1',()=>db.query(`select api.register_device('abcdefabcdefabcdef') r`))).rows[0].r.accounts_on_device===2,'two accounts on one device detected');
await as(ids[2],'aal2',()=>db.query(`select api.admin_block_device('abcdefabcdefabcdef')`));
ok(await as(ids[3],'aal1',()=>thr(()=>db.query(`select api.register_device('abcdefabcdefabcdef')`))),'blocked device rejected');
ok(await as(ids[3],'aal1',()=>thr(()=>db.query(`select api.register_device('short')`))),'bad device hash rejected');
// export and delete
await as(ids[3],'aal1',()=>db.query(`select api.complete_profile('delme_1','D',1990,'EG','',false,'a')`));
ok((await as(ids[3],'aal1',()=>db.query(`select api.export_my_data() d`))).rows[0].d.profile.username==='delme_1','export returns own data');
ok(await as(ids[3],'aal1',()=>thr(()=>db.query(`select api.delete_my_account('no')`))),'delete needs confirmation word');
ok(await as(ids[0],'aal2',()=>thr(()=>db.query(`select api.delete_my_account('DELETE')`))),'root owner cannot delete account');
await as(ids[3],'aal1',()=>db.query(`select api.delete_my_account('DELETE')`));
ok((await db.query(`select (select count(*) from auth.users where id='${ids[3]}')+(select count(*) from app.profiles where id='${ids[3]}')+(select count(*) from app.devices where user_id='${ids[3]}')+(select count(*) from auth.sessions where user_id='${ids[3]}') n`)).rows[0].n==0,'delete removes user, profile, devices, sessions');
ok(await as(ids[2],'aal1',()=>thr(()=>db.query('select * from app.recovery_codes'))),'direct recovery table read denied');
process.exit(t.done('t002'));
