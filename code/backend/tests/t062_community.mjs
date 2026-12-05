// Phase 6 community layer (096): clubs with a cap, the weekly discussion, the question of the day, the suggestion box
// with votes, success stories behind approval, member of the month, titles, the expert mark and the welcome message.
import { makeDb, addUsers, asUser, thr, checker } from './harness.mjs';
import fs from 'node:fs';
const t = checker(), ok = (c, m) => t.ok(m, c);
const all = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => f.replace(/\.sql$/, '')).filter((f) => !f.startsWith('006b'));
const db = await makeDb(all);
ok(true, 'migrations run twice (idempotent)');
const [a, b, staff] = await addUsers(db, 3);
await db.query(`insert into app.roles(user_id,role,is_root) values('${staff}','owner',true)`);
await db.query(`insert into app.profiles(id,username,display_name,birth_year,completed) values
  ('${a}','ann_a','آية',1998,true),('${b}','bob_b','بلال',1999,true),('${staff}','own_r','المالك',1985,true)`);
await db.query(`insert into app.rules_accept(user_id) values('${a}'),('${b}'),('${staff}') on conflict do nothing`);
const as = asUser(db);
const call = (u, sql, aal = 'aal1') => as(u, aal, () => db.query(sql)).then((x) => x.rows[0]?.r);
const err = (u, sql, aal = 'aal1') => as(u, aal, () => thr(() => db.query(sql)));

// --- access
ok(await err('', `select api.clubs_list()`) !== null, 'anonymous cannot list clubs');
ok(await err('', `select api.daily_question()`) !== null, 'anonymous cannot read the question');
ok(await err('', `select api.suggestions_list()`) !== null, 'anonymous cannot read suggestions');
ok(await err(a, `select api.admin_community_set('club','x','y')`) !== null, 'a member cannot create a club');
ok(await err(staff, `select api.admin_community_set('club','fitness','اللياقة')`) !== null, 'staff at aal1 is refused');
ok(await err(staff, `select api.admin_question_set('سؤال',array['أ','ب'],0)`) !== null, 'aal1 staff cannot set the question');

// --- clubs
ok((await call(a, `select api.clubs_list() r`)).length === 0, 'no clubs at the start');
await call(staff, `select api.admin_community_set('club','fitness','نادي اللياقة')`, 'aal2');
let l = await call(a, `select api.clubs_list() r`);
ok(l.length === 1 && l[0].slug === 'fitness' && l[0].members === 0 && l[0].joined === false, 'the new club shows with zero members');
ok(await call(a, `select api.club_join('fitness') r`) === 1, 'joining counts the member');
l = await call(a, `select api.clubs_list() r`);
ok(l[0].joined === true && l[0].members === 1, 'the joiner sees the club as joined');
ok(await err(a, `select api.club_join('nowhere')`) !== null, 'an unknown club is refused');
ok(await call(a, `select api.club_join('fitness') r`) === 1, 'joining twice does not double-count');
await db.query(`update app.settings set value=1 where key='club_max_members'`);
ok(await err(b, `select api.club_join('fitness')`) !== null, 'a full club refuses a new member');
ok(await call(a, `select api.club_join('fitness') r`) === 1, 'an existing member is not pushed out of a full club');
await db.query(`update app.settings set value=500 where key='club_max_members'`);
ok(await call(a, `select api.club_leave('fitness') r`) === 0, 'leaving drops the member');

// --- weekly discussion
ok(await call(a, `select api.discussion_current() r`) === null, 'no discussion reads as null');
await call(staff, `select api.admin_community_set('discussion','إيه أصعب حاجة في القواعد؟')`, 'aal2');
let d = await call(a, `select api.discussion_current() r`);
ok(d && d.topic.startsWith('إيه أصعب') && d.live === false, 'the next discussion is scheduled, not live');
await db.query(`update app.discussions set starts_at=now() - interval '1 minute'`);
ok((await call(a, `select api.discussion_current() r`)).live === true, 'a started discussion reads live');

// --- question of the day
await call(staff, `select api.admin_question_set('إيه معنى كلمة apple؟',array['تفاحة','موزة','عربية'],0)`, 'aal2');
let q = await call(a, `select api.daily_question() r`);
ok(q && q.question.startsWith('إيه معنى') && q.my_choice === null && q.answer === null && q.counts === null, 'the question hides the answer before answering');
q = await call(a, `select api.daily_answer(2) r`);
ok(q.my_choice === 2 && q.answer === 0, 'answering shows my choice and the right answer');
ok(q.counts['2'] === 1, 'the counts include my answer');
q = await call(a, `select api.daily_answer(0) r`);
ok(q.my_choice === 2, 'a second answer cannot replace the first');
ok(await err(a, `select api.daily_answer(9)`) !== null, 'an option outside the list is refused');
ok(await err(staff, `select api.admin_question_set('س',array['أ'],0)`, 'aal2') !== null, 'one option is refused');
ok(await err(staff, `select api.admin_question_set('س',array['أ','ب'],5)`, 'aal2') !== null, 'an answer index outside the options is refused');

// --- suggestion box
const s1 = await call(a, `select api.suggestion_add('  نضيف تمارين استماع  ') r`);
ok(typeof s1 === 'number', 'a suggestion is stored');
ok(await err(a, `select api.suggestion_add('x')`) !== null, 'a two-letter suggestion is refused');
await call(a, `select api.suggestion_add('فكرة تانية للواجهة')`);
await call(a, `select api.suggestion_add('فكرة تالتة للدعم')`);
ok(await err(a, `select api.suggestion_add('فكرة رابعة')`) !== null, 'a fourth suggestion in a day is refused');
ok(await call(b, `select api.suggestion_vote(${s1}) r`) === 1, 'a vote counts');
ok(await call(b, `select api.suggestion_vote(${s1}) r`) === 1, 'voting twice counts once');
l = await call(a, `select api.suggestions_list() r`);
const top = l.find((x) => x.id === s1);
ok(top.votes === 1 && top.mine === true && top.body === 'نضيف تمارين استماع', 'the list shows votes, ownership and trimmed text');
ok(l[0].id === s1, 'the most voted suggestion comes first');
ok(await call(b, `select api.suggestion_unvote(${s1}) r`) === 0, 'unvoting removes the vote');

// --- success stories
ok(await err(a, `select api.story_add('قصة','قصيرة')`) !== null, 'a story body under 20 letters is refused');
const st = await call(a, `select api.story_add('من صفر لشهادة','بدأت من أول مستوى ووصلت لشهادة B1 في ست شهور بفضل التمارين اليومية.') r`);
ok((await call(b, `select api.stories_list() r`)).length === 0, 'an unapproved story stays hidden from others');
ok((await call(a, `select api.stories_list() r`)).some((x) => x.id === st && x.approved === false), 'the author sees her own pending story');
await call(staff, `select api.admin_community_set('story','${st}')`, 'aal2');
ok((await call(b, `select api.stories_list() r`)).some((x) => x.id === st && x.approved === true), 'approval publishes the story');

// --- member of the month, titles, expert mark
await call(staff, `select api.admin_community_set('month','','أداء ممتاز','ann_a')`, 'aal2');
let m = await call(b, `select api.member_of_month() r`);
ok(m && m.member.name === 'آية' && m.note === 'أداء ممتاز', 'member of the month reads with the display name');
await call(staff, `select api.admin_community_set('title','متعلم نشيط','','ann_a')`, 'aal2');
await call(staff, `select api.admin_community_set('expert','القواعد','','ann_a')`, 'aal2');
await db.query(`insert into app.medals(user_id,week,place,xp) values('${a}',date_trunc('week',now())::date,1,900)`);
await db.query(`insert into app.user_badges(user_id,code) values('${a}','first_lesson')`);
await db.query(`insert into app.daily_activity(user_id,day,lessons) values('${a}',(now() at time zone 'utc')::date,2)`);
const ex = await call(b, `select api.profile_extras('ann_a') r`);
ok(ex.found === true && ex.expert_in === 'القواعد', 'the expert mark is public');
ok(ex.titles.includes('متعلم نشيط'), 'the honorary title is public');
ok(ex.trophies.length === 1 && ex.trophies[0].place === 1, 'the medal cabinet reads the medals');
ok(ex.badges.includes('first_lesson'), 'the badge list is public');
ok(ex.member_of_month === new Date().toISOString().slice(0, 7), 'the member-of-month month is public');
ok(ex.daily_goal.target === 3 && ex.daily_goal.done === 2, 'the daily goal ring reads the target and today');
ok((await call(b, `select api.profile_extras('nobody_here') r`)).found === false, 'an unknown username reads as not found');

// --- welcome message
await db.query(`delete from app.notifications where user_id='${b}' and kind='system'`);
await db.query(`update app.profiles set completed=false where id='${b}'`);
await db.query(`update app.profiles set completed=true where id='${b}'`);
const n = await db.query(`select count(*)::int n from app.notifications where user_id='${b}' and kind='system'`);
ok(n.rows[0].n === 1, 'a member who finishes the profile gets one welcome message');
await db.query(`update app.profiles set status_line=null where id='${b}'`);
await db.query(`update app.profiles set completed=true where id='${b}'`);
ok((await db.query(`select count(*)::int n from app.notifications where user_id='${b}' and kind='system'`)).rows[0].n === 1, 'a second update does not send it again');

t.done();
