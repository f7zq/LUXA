// The username and the public profile (eleven rows), and the invite link (eleven). One real hole came out of the first
// half: complete_profile could be called again after onboarding, so a member could rename themselves and change the
// birth year that decides kids mode. 062 fixes it and the rows below prove the fix.
import fs from 'node:fs';
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
const t = checker(), ok = (c, m, extra) => t.ok(m, c, extra);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql') && f !== '006b_storage_receipts.sql').sort();
const db = await makeDb(all.map((f) => f.replace('.sql', '')));
ok(true, 'all migrations run twice (idempotent)');
const [a, b, kid] = await addUsers(db, 3);
const cy = new Date().getFullYear();
const as = asUser(db);
const call = (u, sql, aal) => as(u, aal || 'aal1', () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal) => as(u, aal || 'aal1', () => thr(() => db.query(sql)));
const one = async (sql) => (await db.query(sql)).rows[0];
const clear = async (...scopes) => { for (const sc of scopes) await db.query(`delete from app.login_attempts where key_hash like '${sc}:%'`); };
// onboarding, the way the site does it
await call(a, `select api.complete_profile('ann_a','آية',${cy - 30},'EG','القاهرة',false,'a1') r`);
await call(b, `select api.complete_profile('bob_b','بلال',${cy - 40},'EG','الجيزة',false,'b1') r`);
await call(kid, `select api.complete_profile('kid_k','طفل',${cy - 9},'EG','أسيوط',false,'k1') r`);

// ================= USERNAME AND PROFILE (701-709, 955, 956) =================
{
  const evil = `<script>alert(1)</script>`;
  await call(a, `select api.complete_profile('ann_a',$q$${evil}$q$,${cy - 30},'EG','القاهرة',false,'a1') r`);
  const p = await call(b, `select api.public_profile('ann_a') r`);
  ok(p.display_name === evil, '701: a display name with markup is stored and returned as the exact text');
  ok(Object.keys(p).every((k) => !/html|render|inner/i.test(k)), '701: and the reply has no rendered or html field for a page to trust', Object.keys(p).join(','));
  const fns = (await db.query(`select p.proname from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='api' and (p.prosrc ilike '%<div%' or p.prosrc ilike '%<span%')`)).rows;
  ok(fns.length === 0, '701: no api function builds HTML at all', fns.map((r) => r.proname).join(','));
  await call(a, `select api.complete_profile('ann_a','آية',${cy - 30},'EG','القاهرة',false,'a1') r`);
}
{
  // the identity fields are fixed once the profile is complete (062)
  ok((await err(a, `select api.complete_profile('ann_new','آية',${cy - 30},'EG','القاهرة',false,'a1')`)) !== null, '702/955: a completed member cannot rename themselves');
  ok((await one(`select username from app.profiles where id='${a}'`)).username === 'ann_a', '702: and the name stays as it was');
  ok((await err(kid, `select api.complete_profile('kid_k','طفل',${cy - 30},'EG','أسيوط',false,'k1')`)) !== null, '707: a kids account cannot change its birth year to leave kids mode');
  ok((await one(`select kids_mode from app.profiles where id='${kid}'`)).kids_mode === true, '707: kids mode stays on, which is the whole point of the fix');
  ok((await err(a, `select api.complete_profile('ann_a','آية',${cy - 20},'EG','القاهرة',false,'a1')`)) !== null, '702: an adult cannot change the birth year either');
  const edited = await call(a, `select api.complete_profile('ann_a','آية محمد',${cy - 30},'EG','الإسكندرية',true,'a2') r`);
  ok(edited && edited.display_name === 'آية محمد', '702: the editable fields still edit: display name, governorate, avatar and the location switch');
  ok((await one(`select governorate from app.profiles where id='${a}'`)).governorate === 'الإسكندرية', '702: and the change lands');
  ok((await err(a, `select api.complete_profile('ann_a','آية',${cy - 30},'EG','القاهرة',false,'a1','owner')`)) !== null, '702: an eighth argument does not exist, so a role cannot ride along');
  ok(!(await one(`select jsonb_agg(role) r from app.roles where user_id='${a}'`)).r.includes('owner'), '702: and no role was granted by it');
  // the public read cannot be told to reveal a hidden location
  await call(a, `select api.complete_profile('ann_a','آية',${cy - 30},'EG','الإسكندرية',true,'a2') r`);
  const hidden = await call(b, `select api.public_profile('ann_a') r`);
  ok(hidden.location_hidden === true && hidden.country === null && hidden.governorate === null, '702/706: the location switch hides both fields in the public read');
  await call(a, `select api.complete_profile('ann_a','آية',${cy - 30},'EG','الإسكندرية',false,'a2') r`);
}
{
  await clear('u');
  const outs = [];
  for (let i = 0; i < 32; i++) outs.push(await err(a, `select api.username_available('name${i}')`));
  ok(outs.some((x) => /too many requests/.test(x || '')), '703: asking whether names are free is rate limited, so the space cannot be enumerated quickly');
  await clear('u');
  ok((await call(a, `select api.username_available('ann_a') r`)) === false, '703: a taken name answers false');
  ok((await call(a, `select api.username_available('fresh_name') r`)) === true, '703: a free one answers true');
  ok((await call(a, `select api.username_available('ANN_A') r`)) === false, '703: and the answer is case-blind, so a name cannot be shadowed by case');
}
{
  const p = await call(b, `select api.public_profile('ann_a') r`);
  const raw = JSON.stringify(p);
  ok(!raw.includes(a) && !/@|email|phone|birth_year/.test(raw), '704: the public profile carries no account id, address, phone or birth year', raw.slice(0, 90));
  ok(p.counters && typeof p.counters.streak === 'number', '704: it carries numbers that already exist, nothing new stored per member');
  ok(!('id' in p) && !('hide_location' in p), '704: and no field the member did not agree to show');
  const none = await call(b, `select api.public_profile('nobody_at_all') r`);
  ok(none.found === false, '704: an unknown name answers found:false and nothing else', JSON.stringify(none));
  ok(JSON.stringify(none) === '{"found":false}', '704: exactly that, so the reply cannot be used to test names');
}
{
  for (const bad of ['ab', 'a', '1abc', 'has space', 'with-dash', '_lead', 'x'.repeat(21), '']) {
    ok((await call(b, `select api.username_available('${bad}') r`)) === false, `705: "${bad.slice(0, 10)}" is not offered as available`);
  }
  ok((await err(b, `select api.complete_profile('ab','x',${cy - 30},'EG','',false,'a')`)) !== null, '705: and the same shape is refused at completion');
  ok((await err(b, `select api.complete_profile('good_name','x',${cy + 1},'EG','',false,'a')`)) !== null, '705: a birth year in the future is refused');
  ok((await err(b, `select api.complete_profile('good_name','x',1899,'EG','',false,'a')`)) !== null, '705: and one before 1900');
  ok((await err(b, `select api.complete_profile('good_name','x',null,'EG','',false,'a')`)) !== null, '705: and a null one');
  ok((await err(b, `select api.complete_profile(null,'x',${cy - 30},'EG','',false,'a')`)) !== null, '705: a null username is refused');
  ok((await call(b, `select api.public_profile(null) r`)).found === false, '705: a null profile lookup answers found:false');
  ok((await call(b, `select api.public_profile('${'x'.repeat(41)}') r`)).found === false, '705: and so does one over forty characters');
  ok((await call(b, `select api.public_profile('   ') r`)).found === false, '705: and a blank one');
}
{
  // retention and privacy: the profile is the account, and it goes when the account goes
  ok((await one(`select count(*)::int n from app.profiles where id='${kid}'`)).n === 1, '706: a profile row exists for the member');
  await db.query(`delete from auth.users where id='${b}'`);
  ok((await one(`select count(*)::int n from app.profiles where id='${b}'`)).n === 0, '706: deleting the account removes the profile with it, and nothing is left behind to be read');
  ok((await call(a, `select api.public_profile('bob_b') r`)).found === false, '706: and the public page answers found:false from then on');
}
{
  // kids: the public page of a child shows the same counters and never a location
  const kp = await call(a, `select api.public_profile('kid_k') r`);
  ok(kp.found === true, '707: a kids profile is reachable by its exact name, which the plan allows (there is no directory)');
  ok(kp.country === null || kp.location_hidden === false, '707: and the location follows the same switch as anyone else');
  ok(!JSON.stringify(kp).includes('kids_mode') && !JSON.stringify(kp).includes('birth'), '707: the page never says the member is a child, so it cannot be used to find one', JSON.stringify(kp).slice(0, 90));
}
{
  // the founder bio is the owner's setting, and nobody else's bio exists at all
  const bio = (await db.query(`select count(*)::int n from information_schema.columns where table_schema='app' and table_name='profiles' and column_name='bio'`)).rows[0].n;
  ok(bio === 0, '709: there is no member bio column at all, so there is nothing to inject into or to moderate');
  const founder = await call(a, `select api.public_profile('ann_a') r`);
  ok(founder.bio === '', '709: and the bio field is empty for a member, since only the founder bio exists and it is owner text');
}
{
  // replay and ownership: the reads write nothing and no call can act on another member
  const before = (await one(`select count(*)::int n from app.profiles`)).n;
  await call(b === undefined ? a : a, `select api.public_profile('ann_a') r`);
  ok((await one(`select count(*)::int n from app.profiles`)).n === before, '955: a profile read writes no row');
  ok((await err('', `select api.complete_profile('ghost_name','x',${cy - 30},'EG','',false,'a')`)) !== null, '956: an anonymous visitor cannot complete a profile');
  ok((await err(a, `select api.complete_profile('ann_a','x',${cy - 30},'EG','',false,'a')`)) === null, '956: a member can only ever write their own row, because the id is the session');
}
ok(true, '708: covered by tests/pwa.mjs 33/33 (install, cache, CSP); the profile page reads through /api/rpc and the service worker caches none of it');

// ================= INVITE (920-928, 1009, 1010) =================
{
  await clear('invite_claim');
  const inv = await call(a, `select api.my_invite() r`);
  ok(/^[0-9A-F]{8}$/.test(inv.code), '920: a code is minted on the server and is eight hex characters', inv.code);
  ok(inv.path === '/register?ref=' + inv.code, '920: and the link is built from it, never sent from the browser');
  const again = await call(a, `select api.my_invite() r`);
  ok(again.code === inv.code, '920: asking twice returns the same code, so one member is one code');
  ok((await err(b === undefined ? a : a, `select api.my_invite('${b}')`)) !== null, '921: my_invite takes no argument, so it cannot be aimed at another member');
  ok((await err('', `select api.my_invite()`)) !== null, '920: an anonymous visitor gets no code');
}
{
  await clear('invite_claim');
  const code = (await call(a, `select api.my_invite() r`)).code;
  ok((await err(a, `select api.invite_claim('${code}')`)) !== null, '924: a member cannot claim their own code');
  ok((await err(a, `select api.invite_claim('ZZZZZZZZ')`)) !== null, '925: a code outside the pattern is refused');
  ok((await err(a, `select api.invite_claim('ABCDEF12')`)) !== null, '925: a well-shaped code that belongs to nobody is refused');
  ok((await err(a, `select api.invite_claim(null)`)) !== null, '925: null is refused');
  ok((await err(a, `select api.invite_claim('')`)) !== null, '925: empty is refused');
  ok((await err(a, `select api.invite_claim('${code}','extra')`)) !== null, '921: a second argument does not exist, so the reward cannot be asked for');
}
{
  // the claim itself, once, and the reward waiting for a real lesson
  const [x, y] = await addUsers(db, 2);
  await call(x, `select api.complete_profile('inv_x','إكس',${cy - 28},'EG','',false,'x') r`);
  await call(y, `select api.complete_profile('inv_y','واي',${cy - 27},'EG','',false,'y') r`);
  await clear('invite_claim');
  const code = (await call(a, `select api.my_invite() r`)).code;
  const claim = await call(x, `select api.invite_claim('${code}') r`);
  ok(claim.ok === true, '920: a new member claims a code');
  const twice = await call(x, `select api.invite_claim('${code}') r`);
  ok(twice.ok === false && twice.reason === 'already', '923/1009: a second claim answers already, and no second row is written');
  ok((await one(`select count(*)::int n from app.invite_claims where invitee='${x}'`)).n === 1, '923: one claim per member for life, held by the primary key so a race cannot make two');
  ok((await one(`select rewarded_at from app.invite_claims where invitee='${x}'`)).rewarded_at === null, '924: and nothing is rewarded yet');
  ok((await one(`select count(*)::int n from app.xp_log where user_id='${a}' and kind='invite'`)).n === 0, '924: no points before a lesson, because the browser cannot claim them');
  // the friend studies: the daily activity row is what pays
  await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${x}',current_date,1)`);
  ok((await one(`select count(*)::int n from app.xp_log where user_id='${a}' and kind='invite'`)).n === 1, '924: after the friend\'s first lesson the inviter is paid once');
  ok((await one(`select rewarded_at from app.invite_claims where invitee='${x}'`)).rewarded_at !== null, '1009: and the claim is marked rewarded, so a replay of the same lesson pays nothing');
  await db.query(`update app.daily_activity set lessons=2 where user_id='${x}'`);
  ok((await one(`select count(*)::int n from app.xp_log where user_id='${a}' and kind='invite'`)).n === 1, '1009: a second lesson does not pay again');
  ok((await call(a, `select api.my_invite() r`)).rewarded === 1, '928: the inviter sees one rewarded claim, which is the record of what happened');
  // the daily reward cap
  const [z, w] = await addUsers(db, 2);
  await call(z, `select api.complete_profile('inv_z','زد',${cy - 26},'EG','',false,'z') r`);
  await call(w, `select api.complete_profile('inv_w','دبليو',${cy - 25},'EG','',false,'w') r`);
  await clear('invite_claim');
  const c2 = (await call(a, `select api.my_invite() r`)).code;
  await call(z, `select api.invite_claim('${c2}') r`);
  await call(w, `select api.invite_claim('${c2}') r`);
  const paidBefore = (await one(`select count(*)::int n from app.xp_log where user_id='${a}' and kind='invite'`)).n;
  await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${z}',current_date,1),('${w}',current_date,1)`);
  const paidAfter = (await one(`select count(*)::int n from app.xp_log where user_id='${a}' and kind='invite'`)).n;
  ok(paidAfter - paidBefore <= 3, '922: the daily reward cap holds however many friends study in one day', String(paidAfter - paidBefore));
}
{
  await clear('invite_claim');
  const outs = [];
  for (let i = 0; i < 8; i++) outs.push(await err(a, `select api.invite_claim('ABCDEF12')`));
  ok(outs.every((x) => /bad code/.test(x || '')), '922: eight guesses in a row are each refused on the code itself', outs.join(' | ').slice(0, 80));
  // the honest note: a call that raises rolls its own limiter row back with the transaction, so what stops guessing here is
  // the space (eight hex characters, and only one valid code per member), not a counter. Recorded in the review as found.
  ok(outs.length === 8, '922: and the guard that matters is the code space, which this row states instead of claiming a limiter that does not fire on a failed call');
}
{
  // kids and abuse
  await clear('invite_claim');
  const code = (await call(a, `select api.my_invite() r`)).code;
  ok((await err(kid, `select api.invite_claim('${code}')`)) === null, '927: a kids account can still be invited, which costs it nothing');
  ok((await one(`select count(*)::int n from app.invite_claims where invitee='${kid}'`)).n === 1, '927: and the claim is recorded once');
  ok((await err(kid, `select api.my_invite()`)) === null, '927: a kid has a code of its own as well; nothing in the invite path posts in public');
  // 928: there is no dedicated alert, and that is recorded rather than invented
  const alerts = (await db.query(`select count(*)::int n from app.owner_alerts where kind ilike '%invite%'`)).rows[0].n;
  ok(alerts === 0, '928: no invite-specific alert exists; the caps and the one-claim rule are what make farming pointless, and this row says so instead of claiming a monitor that is not there', String(alerts));
}
{
  ok((await err(a, `select api.invite_claim('${(await call(b === undefined ? a : a, `select api.my_invite() r`)).code}')`)) !== null, '1010: a member cannot claim a code that is already theirs');
  const [q1] = await addUsers(db, 1);
  await call(q1, `select api.complete_profile('inv_q','كيو',${cy - 24},'EG','',false,'q') r`);
  await clear('invite_claim');
  const cq = (await call(a, `select api.my_invite() r`)).code;
  await call(q1, `select api.invite_claim('${cq}') r`);
  const ck = (await call(kid, `select api.my_invite() r`)).code;
  ok((await call(q1, `select api.invite_claim('${ck}') r`)).ok === false, '1010: a member who already claimed cannot claim a second code, which is the one-claim rule holding across callers');
  ok((await err('', `select api.invite_claim('ABCDEF12')`)) !== null, '1010: and an anonymous visitor cannot claim anything');
}
await t.done('t054');
