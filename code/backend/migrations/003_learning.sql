-- LUXA v2, migration 003: learning engine (content, path, gates, placement, 3-step lesson, one question generator,
-- adaptive difficulty, mistake doctor, spaced review with cap, daily goal + weekly freeze, owner settings). Idempotent.
-- Sign-in guard: api.* is executable by role authenticated only (see 001). No per-function "is signed in" check.

-- station order: Foundation is 0, B2 is 4 (B2 is the last level, approved plan).
create or replace function app.levels() returns text[] language sql immutable set search_path='' as $$
  select array['Foundation','A1','A2','B1','B2']
$$;
create or replace function app.level_ord(p_level text) returns int language sql immutable set search_path='' as $$
  select case p_level when 'Foundation' then 0 when 'A1' then 1 when 'A2' then 2 when 'B1' then 3 when 'B2' then 4 else -1 end
$$;

-- content: one row per learnable item, payload kept verbatim from the owner's content export.
create table if not exists app.learn_content(
  item_id text primary key,
  ctype text not null check (ctype in ('foundation','vocabulary','grammar','stories')),
  level text not null check (app.level_ord(level) >= 0),
  ord numeric,
  payload jsonb not null
);
-- the ordered path: 3,098 activities over 79 units; each activity requires the one before it.
create table if not exists app.learn_path(
  activity_id text primary key references app.learn_content(item_id),
  level text not null check (app.level_ord(level) >= 0),
  unit text not null,
  path_order numeric not null,
  requires text references app.learn_path(activity_id),
  mandatory boolean not null default true,
  unique(level, path_order)
);
create table if not exists app.learn_state(
  user_id uuid primary key references auth.users(id) on delete cascade,
  level text not null default 'Foundation' check (app.level_ord(level) >= 0),
  placement_at timestamptz,
  last_qid text,
  updated_at timestamptz not null default now()
);
create table if not exists app.learn_progress(
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_id text not null references app.learn_path(activity_id),
  done_at timestamptz,
  last_score int,
  wrong jsonb,
  updated_at timestamptz not null default now(),
  primary key(user_id, activity_id)
);
-- unit tests and level exams and placement rounds: questions and answers stay server-side, the browser never sees a correct answer.
create table if not exists app.test_sessions(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('lesson','unit','exam','placement','retry','practice')),
  key text not null,
  questions jsonb not null,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  score int,
  missed jsonb
);
create table if not exists app.unit_passed(
  user_id uuid not null references auth.users(id) on delete cascade,
  level text not null,
  unit text not null,
  score int not null,
  passed_at timestamptz not null default now(),
  primary key(user_id, level, unit)
);
-- one row per student per day (Cairo time): how many lessons were passed. Feeds the daily goal and the day streak; kept on the server only.
create table if not exists app.daily_activity(
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  lessons int not null default 0,
  primary key(user_id, day)
);
-- one free freeze day per ISO week: a missed day does not break the streak while the week's freeze is unused.
create table if not exists app.streak_freeze_use(
  user_id uuid not null references auth.users(id) on delete cascade,
  week date not null,
  day date not null,
  primary key(user_id, week)
);
-- mastery ladder: 5 right answers in a row; review gaps 5 minutes, 1 day, 3 days, 1 week, 16 days, 40 days (saved in the database, not the device).
create table if not exists app.word_mastery(
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null references app.learn_content(item_id),
  streak int not null default 0 check (streak between 0 and 5),
  due_at timestamptz not null default now(),
  lapses int not null default 0,
  updated_at timestamptz not null default now(),
  primary key(user_id, item_id)
);
create table if not exists app.skill_points(
  user_id uuid not null references auth.users(id) on delete cascade,
  skill text not null check (skill in ('vocabulary','grammar','listening','writing')),
  correct int not null default 0,
  total int not null default 0,
  consec_ok int not null default 0,
  consec_bad int not null default 0,
  primary key(user_id, skill)
);
-- mistake doctor: every wrong answer is logged here (exportable later, per the recorded decision).
create table if not exists app.mistakes(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text,
  kind text not null,
  qtype text,
  given text,
  created_at timestamptz not null default now()
);
-- owner-editable numbers (server is the only writer).
create table if not exists app.settings(
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  value int not null,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
insert into app.settings(key,value) values('daily_goal',3),('review_cap',20) on conflict do nothing;
create table if not exists app.lesson_notes(
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_id text not null references app.learn_path(activity_id),
  body text not null check (char_length(body) <= 4000),
  updated_at timestamptz not null default now(),
  primary key(user_id, activity_id)
);
create table if not exists app.lesson_favs(
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_id text not null references app.learn_path(activity_id),
  created_at timestamptz not null default now(),
  primary key(user_id, activity_id)
);
alter table app.learn_content enable row level security;
alter table app.learn_path enable row level security;
alter table app.learn_state enable row level security;
alter table app.learn_progress enable row level security;
alter table app.test_sessions enable row level security;
alter table app.unit_passed enable row level security;
alter table app.daily_activity enable row level security;
alter table app.streak_freeze_use enable row level security;
alter table app.word_mastery enable row level security;
alter table app.skill_points enable row level security;
alter table app.mistakes enable row level security;
alter table app.settings enable row level security;
alter table app.lesson_notes enable row level security;
alter table app.lesson_favs enable row level security;

create or replace function app.my_level(p_user uuid) returns text language plpgsql stable security definer set search_path='' as $$
declare l text;
begin
  select level into l from app.learn_state where user_id=p_user;
  return coalesce(l,'Foundation');
end $$;

-- an activity is open when its level is unlocked, the activity it requires is done, and every earlier unit in the level has a passed test.
create or replace function app.activity_open(p_user uuid, p_activity text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from app.learn_path a
    where a.activity_id=p_activity
      and app.level_ord(a.level) <= app.level_ord(app.my_level(p_user))
      and (a.requires is null or exists(select 1 from app.learn_progress pr where pr.user_id=p_user and pr.activity_id=a.requires and pr.done_at is not null))
      and not exists(
        select 1 from (select distinct unit from app.learn_path x where x.level=a.level and x.path_order < (select min(path_order) from app.learn_path y where y.level=a.level and y.unit=a.unit)) earlier
        where not exists(select 1 from app.unit_passed up where up.user_id=p_user and up.level=a.level and up.unit=earlier.unit))
  )
$$;

-- skill name for a content type (writing has no content yet; it comes with the writing exercises).
create or replace function app.skill_of(p_ctype text) returns text language sql immutable set search_path='' as $$
  select case p_ctype when 'grammar' then 'grammar' when 'stories' then 'listening' else 'vocabulary' end
$$;

-- owner-editable number with fallback.
create or replace function app.setting(p_key text, p_default int) returns int language sql stable security definer set search_path='' as $$
  select coalesce((select value from app.settings where key=p_key), p_default)
$$;

-- one right/wrong on a skill: totals plus the consecutive counters that drive adaptive difficulty.
create or replace function app.bump_skill(p_user uuid, p_ctype text, p_ok boolean) returns void language sql security definer set search_path='' as $$
  insert into app.skill_points(user_id,skill,correct,total,consec_ok,consec_bad) values(p_user,app.skill_of(p_ctype),p_ok::int,1,p_ok::int,(not p_ok)::int)
  on conflict(user_id,skill) do update set correct=app.skill_points.correct+(p_ok::int), total=app.skill_points.total+1,
    consec_ok=case when p_ok then app.skill_points.consec_ok+1 else 0 end,
    consec_bad=case when p_ok then 0 else app.skill_points.consec_bad+1 end
$$;

-- mistake doctor: log a wrong answer (exportable later).
create or replace function app.log_mistake(p_user uuid, p_item text, p_kind text, p_qtype text, p_given text) returns void language sql security definer set search_path='' as $$
  insert into app.mistakes(user_id,item_id,kind,qtype,given) values(p_user,p_item,p_kind,p_qtype,left(coalesce(p_given,''),200))
$$;

-- typed answers compare after normalization (case, spacing), never exact raw strings.
create or replace function app.norm(p text) returns text language sql immutable set search_path='' as $$
  select lower(trim(regexp_replace(coalesce(p,''),'\s+',' ','g')))
$$;

-- the whole roadmap for the signed-in student: per level, counts and state; plus where to continue and the suggested next activity.
create or replace function api.learn_overview() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_level text := app.my_level(auth.uid());
begin
  return jsonb_build_object(
    'level', v_level,
    'placed', exists(select 1 from app.learn_state where user_id=auth.uid() and placement_at is not null),
    'levels', (select jsonb_agg(jsonb_build_object('level', l.level, 'ord', app.level_ord(l.level),
        'state', case when app.level_ord(l.level) < app.level_ord(v_level) then 'done' when l.level = v_level then 'current' else 'locked' end,
        'total', l.total, 'done', coalesce(d.done,0)) order by app.level_ord(l.level))
      from (select s.level, count(a.activity_id) total from unnest(app.levels()) s(level)
            left join app.learn_path a on a.level=s.level and a.mandatory group by s.level) l
      left join (select p.level, count(*) done from app.learn_progress pr join app.learn_path p on p.activity_id=pr.activity_id where pr.user_id=auth.uid() and pr.done_at is not null and p.mandatory group by p.level) d on d.level=l.level),
    'continue', (select jsonb_build_object('activity_id', a.activity_id, 'unit', a.unit)
      from app.learn_path a where a.level=v_level and app.activity_open(auth.uid(), a.activity_id)
        and not exists(select 1 from app.learn_progress pr where pr.user_id=auth.uid() and pr.activity_id=a.activity_id and pr.done_at is not null)
      order by a.path_order limit 1),
    'reviews_due', (select count(*) from app.word_mastery where user_id=auth.uid() and due_at <= now()),
    'skills', (select coalesce(jsonb_object_agg(skill, jsonb_build_object('correct',correct,'total',total)),'{}') from app.skill_points where user_id=auth.uid())
  );
end $$;

-- one unit's activities with their state for this student.
create or replace function api.learn_unit(p_level text, p_unit text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if app.level_ord(p_level) > app.level_ord(app.my_level(auth.uid())) then raise exception 'level locked' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('activity_id', a.activity_id, 'order', a.path_order, 'mandatory', a.mandatory,
      'ctype', c.ctype, 'title', coalesce(c.payload->>'title', c.payload->>'word', a.activity_id),
      'open', app.activity_open(auth.uid(), a.activity_id),
      'done', pr.done_at is not null, 'fav', f.created_at is not null, 'noted', n.body is not null) order by a.path_order),'[]')
    from app.learn_path a
    join app.learn_content c on c.item_id=a.activity_id
    left join app.learn_progress pr on pr.user_id=auth.uid() and pr.activity_id=a.activity_id
    left join app.lesson_favs f on f.user_id=auth.uid() and f.activity_id=a.activity_id
    left join app.lesson_notes n on n.user_id=auth.uid() and n.activity_id=a.activity_id
    where a.level=p_level and a.unit=p_unit);
end $$;

-- the list of units of a level with pass state.
create or replace function api.learn_units(p_level text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if app.level_ord(p_level) > app.level_ord(app.my_level(auth.uid())) then raise exception 'level locked' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('unit', u.unit, 'total', u.total, 'done', coalesce(d.done,0), 'passed', up.passed_at is not null) order by min(u.first)),'[]')
    from (select unit, count(*) total, min(path_order) first from app.learn_path where level=p_level group by unit) u
    left join (select p.unit, count(*) done from app.learn_progress pr join app.learn_path p on p.activity_id=pr.activity_id and pr.user_id=auth.uid() and pr.done_at is not null and p.level=p_level group by p.unit) d on d.unit=u.unit
    left join app.unit_passed up on up.user_id=auth.uid() and up.level=p_level and up.unit=u.unit
    group by u.unit, u.total, d.done, up.passed_at);
end $$;

-- open one activity (the lesson card): full content payload, only when the gate allows it. Authored questions never ship.
create or replace function api.learn_open(p_activity text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.activity_open(auth.uid(), p_activity) then raise exception 'locked' using errcode='42501'; end if;
  return (select jsonb_build_object('activity_id', a.activity_id, 'level', a.level, 'unit', a.unit, 'ctype', c.ctype, 'payload', c.payload - 'questions',
      'done', pr.done_at is not null, 'wrong', pr.wrong,
      'note', n.body, 'fav', f.created_at is not null)
    from app.learn_path a
    join app.learn_content c on c.item_id=a.activity_id
    left join app.learn_progress pr on pr.user_id=auth.uid() and pr.activity_id=a.activity_id
    left join app.lesson_notes n on n.user_id=auth.uid() and n.activity_id=a.activity_id
    left join app.lesson_favs f on f.user_id=auth.uid() and f.activity_id=a.activity_id
    where a.activity_id=p_activity);
end $$;

-- word review: what is due now, capped at the owner-set daily cap. due_today is the honest number the counter shows.
create or replace function api.review_due() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_cap int := app.setting('review_cap',20);
begin
  return jsonb_build_object(
    'cap', v_cap,
    'total_due', (select count(*) from app.word_mastery where user_id=auth.uid() and due_at <= now()),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('item_id', m.item_id, 'streak', m.streak, 'lapses', m.lapses,
        'word', c.payload->>'word', 'ar', c.payload->>'ar', 'ipa', c.payload->>'ipa', 'due_at', m.due_at) order by m.due_at),'[]')
      from (select * from app.word_mastery where user_id=auth.uid() and due_at <= now() order by due_at limit v_cap) m
      join app.learn_content c on c.item_id=m.item_id));
end $$;

-- answer a review word: right moves one rung up the ladder, wrong sends it back to the start.
-- a stubborn word (4+ lapses) gets a special card (explanation + example + a different question type) and defers to the next session.
create or replace function api.review_answer(p_item text, p_correct boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_gap interval; v_streak int; v_lapses int; v_card jsonb;
begin
  perform app.rate_limit('review_answer', 120);
  if not exists(select 1 from app.word_mastery where user_id=auth.uid() and item_id=p_item) then raise exception 'not in your bank' using errcode='22023'; end if;
  if p_correct then
    update app.word_mastery set streak=least(streak+1,5), updated_at=now() where user_id=auth.uid() and item_id=p_item returning streak into v_streak;
    v_gap := (array[interval '5 minutes', interval '1 day', interval '3 days', interval '7 days', interval '16 days', interval '40 days'])[v_streak+1];
  else
    update app.word_mastery set streak=0, lapses=lapses+1, updated_at=now() where user_id=auth.uid() and item_id=p_item returning streak, lapses into v_streak, v_lapses;
    perform app.log_mistake(auth.uid(), p_item, 'review', null, null);
    if v_lapses >= 4 then
      -- stubborn: special card, deferred to another session (tomorrow), per the approved plan
      select jsonb_build_object('word', c.payload->>'word', 'ar', c.payload->>'ar', 'ipa', c.payload->>'ipa',
          'explanation', c.payload->>'ar_expl', 'example', c.payload->'ex'->>'en') into v_card
        from app.learn_content c where c.item_id=p_item;
      update app.word_mastery set due_at=now()+interval '1 day' where user_id=auth.uid() and item_id=p_item;
      perform app.bump_skill(auth.uid(), 'vocabulary', false);
      return jsonb_build_object('streak', 0, 'mastered', false, 'stubborn', true, 'card', v_card, 'due_at', (select due_at from app.word_mastery where user_id=auth.uid() and item_id=p_item));
    end if;
    v_gap := interval '5 minutes';
  end if;
  update app.word_mastery set due_at=now()+v_gap where user_id=auth.uid() and item_id=p_item;
  perform app.bump_skill(auth.uid(), 'vocabulary', p_correct);
  return jsonb_build_object('streak', v_streak, 'mastered', v_streak >= 5, 'stubborn', false, 'due_at', (select due_at from app.word_mastery where user_id=auth.uid() and item_id=p_item));
end $$;

-- mistake doctor: the weakest 3 (most lapsed words this week + weakest skill), with a practice session over them.
create or replace function api.weakest() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  return jsonb_build_object(
    'words', (select coalesce(jsonb_agg(jsonb_build_object('item_id', m.item_id, 'lapses', m.lapses,
        'word', c.payload->>'word', 'ar', c.payload->>'ar') order by m.lapses desc, m.updated_at desc),'[]')
      from (select * from app.word_mastery where user_id=auth.uid() and lapses > 0 order by lapses desc, updated_at desc limit 3) m
      join app.learn_content c on c.item_id=m.item_id),
    'skill', (select skill from app.skill_points where user_id=auth.uid() and total >= 5 order by (correct::numeric/total) asc limit 1));
end $$;

create or replace function api.weakest_practice() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_q jsonb;
begin
  perform app.rate_limit('weakest_practice', 20);
  v_q := (select coalesce(jsonb_agg(app.build_question(m.item_id, null, null, false)),'[]')
    from (select item_id from app.word_mastery where user_id=auth.uid() and lapses > 0 order by lapses desc, updated_at desc limit 3) m);
  return app.open_session('practice', 'weakest', v_q);
end $$;

-- right after a placement result the student may start one level easier. Never harder, and only within an hour of the result.
create or replace function api.placement_easier() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_state app.learn_state; v_ord int;
begin
  perform app.rate_limit('placement_easier', 10);
  select * into v_state from app.learn_state where user_id=auth.uid();
  if v_state.placement_at is null or v_state.placement_at < now()-interval '1 hour' then raise exception 'no fresh placement' using errcode='42501'; end if;
  v_ord := app.level_ord(v_state.level);
  if v_ord > 0 then
    update app.learn_state set level=(app.levels())[v_ord], updated_at=now() where user_id=auth.uid();
  end if;
  return jsonb_build_object('level', app.my_level(auth.uid()));
end $$;

-- the gentle daily goal (owner-set) and day streak with one free freeze day per ISO week, Cairo time.
create or replace function api.learn_today() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_done int; v_streak int := 0; v_d date; v_first date; v_week date;
begin
  select lessons into v_done from app.daily_activity where user_id=auth.uid() and day=v_today;
  v_done := coalesce(v_done,0);
  select min(day) into v_first from app.daily_activity where user_id=auth.uid() and lessons > 0;
  if v_first is not null then
    -- today counts when it has lessons; otherwise the streak counts back from yesterday (today is still open)
    v_d := case when v_done > 0 then v_today else v_today - 1 end;
    while v_d >= v_first loop
      if exists(select 1 from app.daily_activity where user_id=auth.uid() and day=v_d and lessons > 0) then
        v_streak := v_streak + 1; v_d := v_d - 1;
      else
        v_week := date_trunc('week', v_d)::date;
        if exists(select 1 from app.streak_freeze_use where user_id=auth.uid() and day=v_d) then
          v_streak := v_streak + 1; v_d := v_d - 1;  -- the recorded freeze keeps covering that day
        elsif exists(select 1 from app.streak_freeze_use where user_id=auth.uid() and week=v_week) then exit;
        else
          insert into app.streak_freeze_use(user_id,week,day) values(auth.uid(),v_week,v_d) on conflict do nothing;
          v_streak := v_streak + 1; v_d := v_d - 1;
        end if;
      end if;
    end loop;
  end if;
  return jsonb_build_object('goal', app.setting('daily_goal',3), 'done', v_done, 'streak', v_streak,
    'freeze_used_this_week', exists(select 1 from app.streak_freeze_use where user_id=auth.uid() and week=date_trunc('week', v_today)::date));
end $$;

-- notes and favorites
create or replace function api.note_set(p_activity text, p_body text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from app.learn_path where activity_id=p_activity) then raise exception 'unknown activity' using errcode='22023'; end if;
  if coalesce(p_body,'')='' then delete from app.lesson_notes where user_id=auth.uid() and activity_id=p_activity;
  else insert into app.lesson_notes(user_id,activity_id,body,updated_at) values(auth.uid(),p_activity,p_body,now())
    on conflict(user_id,activity_id) do update set body=p_body, updated_at=now(); end if;
end $$;

create or replace function api.fav_toggle(p_activity text) returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from app.learn_path where activity_id=p_activity) then raise exception 'unknown activity' using errcode='22023'; end if;
  if exists(select 1 from app.lesson_favs where user_id=auth.uid() and activity_id=p_activity) then
    delete from app.lesson_favs where user_id=auth.uid() and activity_id=p_activity; return false;
  end if;
  insert into app.lesson_favs(user_id,activity_id) values(auth.uid(),p_activity); return true;
end $$;

-- Question engine. ONE generator for every question type (zero-duplication law). Answers never leave the database.
-- Types for vocabulary: mcq_ar (word->meaning), mcq_word (meaning->word), fill_gap (example with the word blanked, typed),
-- dictation (type the word from meaning+ipa, typed), order (reorder the example's words), listen (browser speech, optional).
-- Types for grammar/foundation/stories: their authored questions.
create or replace function app.qtypes(c app.learn_content) returns text[] language sql immutable set search_path='' as $$
  select case when c.ctype='vocabulary' then
    case when coalesce(c.payload->'ex'->>'en','') <> '' and position(lower(c.payload->>'word') in lower(c.payload->'ex'->>'en')) > 0
      then array['mcq_ar','mcq_word','fill_gap','dictation','order','listen']
      else array['mcq_ar','mcq_word','dictation','listen'] end
    else array['authored'] end
$$;

-- wrong options from near neighbours (same level, same theme and part of speech when p_far is false;
-- deliberately far apart when the student needs it easier). isomorphic per the approved plan.
create or replace function app.distractors(c app.learn_content, p_field text, p_far boolean) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(v order by random()),'[]') from (
    select x.payload->>p_field v from app.learn_content x
    where x.ctype='vocabulary' and x.level=c.level and x.item_id<>c.item_id
      and case when p_far then x.payload->>'theme' is distinct from c.payload->>'theme'
               else x.payload->>'theme' is not distinct from c.payload->>'theme' and x.payload->>'pos' is not distinct from c.payload->>'pos' end
      and x.payload->>p_field is not null
    order by random() limit 3) d
$$;

create or replace function app.build_question(p_item text, p_type text, p_n int, p_easy boolean) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c app.learn_content; v_types text[]; v_ex text; v_word text; v_pos int; v_opts jsonb;
begin
  select * into c from app.learn_content where item_id=p_item;
  if not found then return null; end if;
  if c.ctype='vocabulary' then
    v_types := app.qtypes(c);
    v_word := c.payload->>'word';
    v_ex := coalesce(c.payload->'ex'->>'en','');
    if p_type is null or not (p_type = any(v_types)) then p_type := v_types[1+floor(random()*array_length(v_types,1))::int]; end if;
    case p_type
    when 'mcq_word' then
      v_opts := (select jsonb_agg(o order by random()) from (select c.payload->>'word' o union all select jsonb_array_elements_text(app.distractors(c,'word',p_easy))) u);
      return jsonb_build_object('id', c.item_id||'#mcq_word', 'item', c.item_id, 'q', 'Which English means "'||(c.payload->>'ar')||'"?',
        'options', v_opts, 'answer', c.payload->>'word', 'explanation', c.payload->>'ar_expl', 'hint', case when p_easy then c.payload->>'ar_expl' end);
    when 'fill_gap' then
      v_pos := position(lower(v_word) in lower(v_ex));
      return jsonb_build_object('id', c.item_id||'#fill_gap', 'item', c.item_id,
        'q', left(v_ex, v_pos-1)||'____'||substr(v_ex, v_pos+length(v_word)), 'options', null, 'typed', true,
        'answer', v_word, 'explanation', c.payload->>'ar_expl', 'hint', case when p_easy then c.payload->>'ipa' end);
    when 'dictation' then
      return jsonb_build_object('id', c.item_id||'#dictation', 'item', c.item_id,
        'q', 'Type the English word: "'||(c.payload->>'ar')||'" '||coalesce(c.payload->>'ipa',''), 'options', null, 'typed', true,
        'answer', v_word, 'explanation', c.payload->>'ar_expl', 'hint', case when p_easy then c.payload->>'ar_expl' end);
    when 'order' then
      v_opts := (select jsonb_agg(w order by random()) from (select regexp_split_to_table(v_ex,'\s+') w) s);
      return jsonb_build_object('id', c.item_id||'#order', 'item', c.item_id, 'q', 'Put the words in order', 'options', v_opts, 'typed', true,
        'answer', v_ex, 'explanation', c.payload->>'ar_expl');
    else -- mcq_ar and listen share the shape; listen adds the speech flag for the browser
      v_opts := (select jsonb_agg(o order by random()) from (select c.payload->>'ar' o union all select jsonb_array_elements_text(app.distractors(c,'ar',p_easy))) u);
      return jsonb_build_object('id', c.item_id||'#'||p_type, 'item', c.item_id,
        'q', case when p_type='listen' then 'Listen and choose the meaning' else 'What does "'||v_word||'" mean?' end,
        'word', case when p_type='listen' then v_word end,
        'options', v_opts, 'answer', c.payload->>'ar', 'explanation', c.payload->>'ar_expl', 'hint', case when p_easy then c.payload->>'ar_expl' end);
    end case;
  end if;
  -- authored questions (grammar, foundation, stories)
  return (select jsonb_build_object('id', c.item_id||'#auth'||p_n, 'item', c.item_id, 'q', e.q->>'q', 'options', e.q->'options', 'answer', e.q->>'answer', 'explanation', e.q->>'explanation')
    from jsonb_array_elements(c.payload->'questions') with ordinality e(q,n) where e.n=p_n);
end $$;

-- the pool (unit test / exam / placement): vocabulary contributes one generated question of a random type, the rest their authored ones.
create or replace function app.question_pool(p_level text, p_unit text, p_item text) returns table(item_id text, qtype text, n int) language sql stable security definer set search_path='' as $$
  select c.item_id, case when c.ctype='vocabulary' then 'v' else 'a' end, e.n::int
  from app.learn_content c
  left join lateral jsonb_array_elements(c.payload->'questions') with ordinality e(q,n) on c.ctype<>'vocabulary'
  where (p_item is null or c.item_id=p_item) and (p_level is null or c.level=p_level)
    and (p_unit is null or exists(select 1 from app.learn_path a where a.activity_id=c.item_id and a.unit=p_unit))
    and (c.ctype='vocabulary' or e.n is not null)
$$;

create or replace function app.make_questions(p_level text, p_unit text, p_n int, p_hard boolean) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(app.build_question(s.item_id,
      case when s.qtype='v' then case when p_hard then 'dictation' else null end else null end, s.n, false)),'[]')
  from (select * from app.question_pool(p_level, p_unit, null) order by random() limit p_n) s
$$;

-- store a session (answers stay in the table) and return only the questions and options. Never the same question twice in a row.
create or replace function app.open_session(p_kind text, p_key text, p_q jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_last text;
begin
  if p_q is null or jsonb_array_length(p_q)=0 then raise exception 'no questions' using errcode='22023'; end if;
  select last_qid into v_last from app.learn_state where user_id=auth.uid();
  if v_last is not null and jsonb_array_length(p_q) > 1 and p_kind in ('lesson','practice') then
    p_q := (select coalesce(jsonb_agg(e),'[]') from jsonb_array_elements(p_q) e where e->>'id' is distinct from v_last);
  end if;
  insert into app.test_sessions(user_id,kind,key,questions) values(auth.uid(),p_kind,p_key,p_q) returning id into v_id;
  insert into app.learn_state(user_id,last_qid,updated_at) values(auth.uid(), p_q->0->>'id', now())
    on conflict(user_id) do update set last_qid=excluded.last_qid, updated_at=now();
  return jsonb_build_object('session', v_id, 'questions', (select jsonb_agg(jsonb_build_object('id', e->>'id', 'q', e->>'q', 'options', e->'options', 'typed', e->'typed', 'listen', e->'word', 'hint', e->'hint')) from jsonb_array_elements(p_q) e));
end $$;

-- the consecutive counters of one skill drive the served difficulty: 2 wrongs in a row = easier (+hint), 5 right = harder (typing).
create or replace function app.my_consec(p_user uuid, p_ctype text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('ok', coalesce(consec_ok,0), 'bad', coalesce(consec_bad,0)) from app.skill_points where user_id=p_user and skill=app.skill_of(p_ctype)
$$;

-- the 3-step lesson: step 2 is practice (2 easy questions, instant feedback, never gates), step 3 is the check (4 questions, 3+ types mixed).
create or replace function api.practice_start(p_activity text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_c app.learn_content; v_q jsonb; v_easy boolean; v_types text[];
begin
  perform app.rate_limit('practice_start', 60);
  if not app.activity_open(auth.uid(), p_activity) then raise exception 'locked' using errcode='42501'; end if;
  select * into v_c from app.learn_content where item_id=p_activity;
  v_easy := coalesce((app.my_consec(auth.uid(), v_c.ctype)->>'bad')::int,0) >= 2;
  if v_c.ctype='vocabulary' then
    v_q := jsonb_build_array(app.build_question(p_activity, 'mcq_ar', null, v_easy), app.build_question(p_activity, 'mcq_word', null, v_easy));
  else
    v_q := (select coalesce(jsonb_agg(app.build_question(p_activity, null, s.n::int, v_easy)),'[]') from (select n from jsonb_array_elements(v_c.payload->'questions') with ordinality e(q,n) order by n limit 2) s);
  end if;
  return app.open_session('practice', p_activity, v_q);
end $$;

-- practice feedback per question: the right answer and why in Arabic, a logged mistake when wrong, and the "take a breath" flag.
create or replace function api.practice_answer(p_session uuid, p_qid text, p_answer text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_s app.test_sessions; v_q jsonb; v_ok boolean; v_ctype text; v_bad int;
begin
  perform app.rate_limit('practice_answer', 240);
  select * into v_s from app.test_sessions where id=p_session and user_id=auth.uid() and kind='practice';
  if not found then raise exception 'unknown session' using errcode='22023'; end if;
  select e into v_q from jsonb_array_elements(v_s.questions) e where e->>'id'=p_qid;
  if v_q is null then raise exception 'unknown question' using errcode='22023'; end if;
  v_ok := case when coalesce((v_q->>'typed')::boolean,false) then app.norm(v_q->>'answer') = app.norm(p_answer) else v_q->>'answer' = p_answer end;
  select ctype into v_ctype from app.learn_content where item_id=v_q->>'item';
  perform app.bump_skill(auth.uid(), v_ctype, v_ok);
  if not v_ok then perform app.log_mistake(auth.uid(), v_q->>'item', 'practice', split_part(p_qid,'#',2), p_answer); end if;
  v_bad := coalesce((app.my_consec(auth.uid(), v_ctype)->>'bad')::int,0);
  return jsonb_build_object('ok', v_ok, 'answer', v_q->>'answer', 'explanation', v_q->>'explanation', 'breath', v_bad >= 4);
end $$;

-- the check after a lesson (step 3): 4 questions mixing 3+ types for vocabulary; authored questions otherwise. 80 or more marks it done.
create or replace function api.learn_start(p_activity text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_c app.learn_content; v_q jsonb; v_easy boolean; v_hard boolean; v_types text[]; v_picked text[]; i int; v_t text;
begin
  perform app.rate_limit('learn_start', 60);
  if not app.activity_open(auth.uid(), p_activity) then raise exception 'locked' using errcode='42501'; end if;
  select * into v_c from app.learn_content where item_id=p_activity;
  v_easy := coalesce((app.my_consec(auth.uid(), v_c.ctype)->>'bad')::int,0) >= 2;
  v_hard := coalesce((app.my_consec(auth.uid(), v_c.ctype)->>'ok')::int,0) >= 5;
  if v_c.ctype='vocabulary' then
    v_types := app.qtypes(v_c);
    if v_hard then v_types := (select array_agg(t order by case when t in ('dictation','fill_gap','order') then 0 else 1 end, random()) from unnest(v_types) t); end if;
    -- 4 questions over 3+ distinct types (typed types first when harder); id gets a suffix so a repeated type never collides
    v_picked := (select array_agg(t) from (select v_types[1+(g % array_length(v_types,1))] t from generate_series(0,3) g order by case when g < array_length(v_types,1) then 0 else 1 end, random()) s);
    v_q := '[]';
    for i in 0..3 loop
      v_t := v_picked[i+1];
      v_q := v_q || jsonb_build_array(jsonb_set(app.build_question(p_activity, v_t, null, v_easy), '{id}', to_jsonb(p_activity||'#'||v_t||'#'||i)));
    end loop;
  else
    v_q := (select coalesce(jsonb_agg(app.build_question(p_activity, null, s.n::int, v_easy)),'[]') from (select n from jsonb_array_elements(v_c.payload->'questions') with ordinality e(q,n) order by n offset 2) s);
    if jsonb_array_length(coalesce(v_q,'[]'))=0 then
      v_q := (select coalesce(jsonb_agg(app.build_question(p_activity, null, s.n::int, v_easy)),'[]') from (select n from jsonb_array_elements(v_c.payload->'questions') with ordinality e(q,n) order by n) s);
    end if;
  end if;
  return app.open_session('lesson', p_activity, v_q);
end $$;

-- start a unit test, a level exam, or a placement round. Gate rules are enforced here.
create or replace function api.test_start(p_kind text, p_level text, p_unit text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_q jsonb; v_state record; v_hard boolean;
begin
  perform app.rate_limit('test_start', 20);
  if p_kind not in ('unit','exam','placement') then raise exception 'bad kind' using errcode='22023'; end if;
  if app.level_ord(p_level) < 0 then raise exception 'bad level' using errcode='22023'; end if;
  select * into v_state from app.learn_state where user_id=auth.uid();
  v_hard := coalesce((app.my_consec(auth.uid(), 'vocabulary')->>'ok')::int,0) >= 5;
  if p_kind='placement' then
    if v_state.placement_at is not null and v_state.placement_at > now()-interval '7 days' then raise exception 'placement retake after 7 days' using errcode='42501'; end if;
    v_q := app.make_questions(p_level, null, 5, v_hard);
  elsif p_kind='unit' then
    if app.level_ord(p_level) > app.level_ord(app.my_level(auth.uid())) then raise exception 'level locked' using errcode='42501'; end if;
    if p_unit is null then raise exception 'bad unit' using errcode='22023'; end if;
    -- every mandatory activity of the unit must be done first
    if exists(select 1 from app.learn_path a where a.level=p_level and a.unit=p_unit and a.mandatory
        and not exists(select 1 from app.learn_progress pr where pr.user_id=auth.uid() and pr.activity_id=a.activity_id and pr.done_at is not null))
      then raise exception 'finish the unit first' using errcode='42501'; end if;
    v_q := app.make_questions(p_level, p_unit, 10, v_hard);
  else
    if p_level is distinct from app.my_level(auth.uid()) then raise exception 'not your level' using errcode='42501'; end if;
    -- every unit of the level must be passed first
    if exists(select 1 from (select distinct unit from app.learn_path where level=p_level) u
        where not exists(select 1 from app.unit_passed up where up.user_id=auth.uid() and up.level=p_level and up.unit=u.unit))
      then raise exception 'pass all units first' using errcode='42501'; end if;
    v_q := app.make_questions(p_level, null, 20, v_hard);
  end if;
  return app.open_session(p_kind, p_level||':'||coalesce(p_unit,''), v_q);
end $$;

-- submit answers {question id: answer}. Scoring and every gate happen here, never in the browser.
-- Typed answers compare normalized. Wrong answers are logged for the mistake doctor and move the difficulty counters.
create or replace function api.test_submit(p_session uuid, p_answers jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_s record; v_review jsonb; v_total int; v_right int; v_pct int; v_level text; v_unit text; v_ord int; v_next text; v_ctype text; v_wrong jsonb; v_bad int;
begin
  select * into v_s from app.test_sessions where id=p_session and user_id=auth.uid() and done_at is null for update;
  if not found then raise exception 'unknown session' using errcode='22023'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', q->>'id', 'item', q->>'item', 'q', q->>'q', 'answer', q->>'answer', 'explanation', q->>'explanation',
      'given', p_answers->>(q->>'id'),
      'ok', coalesce(case when coalesce((q->>'typed')::boolean,false) then app.norm(q->>'answer') = app.norm(p_answers->>(q->>'id')) else q->>'answer' = p_answers->>(q->>'id') end, false))),'[]') into v_review from jsonb_array_elements(v_s.questions) q;
  select count(*), count(*) filter (where (r->>'ok')::boolean) into v_total, v_right from jsonb_array_elements(v_review) r;
  v_pct := round(v_right * 100.0 / v_total);
  update app.test_sessions set done_at=now(), score=v_pct, missed=(select coalesce(jsonb_agg(r->>'id'),'[]') from jsonb_array_elements(v_review) r where not (r->>'ok')::boolean) where id=p_session;
  -- mistake doctor + difficulty counters, per question
  insert into app.mistakes(user_id,item_id,kind,qtype,given)
    select auth.uid(), r->>'item', v_s.kind, split_part(r->>'id','#',2), r->>'given' from jsonb_array_elements(v_review) r where not (r->>'ok')::boolean;
  perform app.bump_skill(auth.uid(), (select ctype from app.learn_content where item_id=r->>'item'), (r->>'ok')::boolean) from jsonb_array_elements(v_review) r;
  v_level := split_part(v_s.key,':',1); v_unit := nullif(split_part(v_s.key,':',2),'');
  if v_s.kind='lesson' then
    v_wrong := (select coalesce(jsonb_agg(jsonb_build_object('id', r->>'id', 'q', r->>'q')),'[]') from jsonb_array_elements(v_review) r where not (r->>'ok')::boolean);
    insert into app.learn_progress(user_id,activity_id,done_at,last_score,wrong,updated_at)
      values(auth.uid(), v_s.key, case when v_pct>=80 then now() end, v_pct, v_wrong, now())
      on conflict(user_id,activity_id) do update set done_at=case when v_pct>=80 then now() else app.learn_progress.done_at end, last_score=v_pct, wrong=v_wrong, updated_at=now();
    select ctype into v_ctype from app.learn_content where item_id=v_s.key;
    if v_pct>=80 then
      insert into app.daily_activity(user_id,day,lessons) values(auth.uid(), (now() at time zone 'Africa/Cairo')::date, 1)
        on conflict(user_id,day) do update set lessons=app.daily_activity.lessons+1;
    end if;
    -- a finished vocabulary word enters the mastery bank, first review in 5 minutes
    if v_pct>=80 and v_ctype='vocabulary' then
      insert into app.word_mastery(user_id,item_id,due_at) values(auth.uid(), v_s.key, now()+interval '5 minutes') on conflict do nothing;
    end if;
    v_bad := coalesce((app.my_consec(auth.uid(), v_ctype)->>'bad')::int,0);
    return jsonb_build_object('kind','lesson','score',v_pct,'done',v_pct>=80,'review',v_review,'breath',v_bad>=4,
      'next', (select a.activity_id from app.learn_path a where a.level=(select level from app.learn_path where activity_id=v_s.key)
        and app.activity_open(auth.uid(), a.activity_id)
        and not exists(select 1 from app.learn_progress pr where pr.user_id=auth.uid() and pr.activity_id=a.activity_id and pr.done_at is not null)
        order by a.path_order limit 1));
  elsif v_s.kind='unit' then
    if v_pct >= 80 then insert into app.unit_passed(user_id,level,unit,score) values(auth.uid(),v_level,v_unit,v_pct)
      on conflict(user_id,level,unit) do update set score=greatest(app.unit_passed.score, excluded.score), passed_at=now(); end if;
    return jsonb_build_object('kind','unit','score',v_pct,'passed',v_pct>=80,
      'weak', (select coalesce(jsonb_agg(distinct r->>'item'),'[]') from jsonb_array_elements(v_review) r where not (r->>'ok')::boolean));
  elsif v_s.kind='retry' or v_s.kind='practice' then
    return jsonb_build_object('kind',v_s.kind,'score',v_pct,'passed',v_pct>=80,'review',v_review);
  elsif v_s.kind='exam' then
    if v_pct >= 80 and v_level <> 'B2' then
      v_next := (app.levels())[app.level_ord(v_level)+2];
      insert into app.learn_state(user_id,level,updated_at) values(auth.uid(),v_next,now())
        on conflict(user_id) do update set level=v_next, updated_at=now();
    end if;
    return jsonb_build_object('kind','exam','score',v_pct,'passed',v_pct>=80,'level_done',v_pct>=80);
  else
    v_ord := app.level_ord(v_level);
    if v_right >= 4 and v_ord < 4 then v_ord := v_ord+1;
    elsif v_right <= 2 and v_ord > 0 then v_ord := v_ord-1;
    else
      insert into app.learn_state(user_id,level,placement_at,updated_at) values(auth.uid(),v_level,now(),now())
        on conflict(user_id) do update set level=v_level, placement_at=now(), updated_at=now();
      return jsonb_build_object('kind','placement','done',true,'level',v_level,'score',v_pct);
    end if;
    return jsonb_build_object('kind','placement','done',false,'next_level',(app.levels())[v_ord+1],'score',v_pct);
  end if;
end $$;

-- retry only the questions missed in a finished unit test. Practice: it gives a score but never opens a gate; the unit test itself still decides.
create or replace function api.test_retry(p_session uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_s record; v_missed jsonb; v_q jsonb;
begin
  perform app.rate_limit('test_retry', 20);
  select * into v_s from app.test_sessions where id=p_session and user_id=auth.uid() and kind='unit' and done_at is not null and score < 80;
  if not found then raise exception 'unknown session' using errcode='22023'; end if;
  -- the missed questions are those of this session that the student did not get right (their answers were scored at submit time)
  v_missed := (select coalesce(jsonb_agg(q),'[]') from jsonb_array_elements(v_s.questions) q where q->>'id' = any(select jsonb_array_elements_text(v_s.missed)));
  if jsonb_array_length(v_missed)=0 then raise exception 'nothing to retry' using errcode='22023'; end if;
  v_q := (select jsonb_agg(app.build_question(q->>'item',
      case when split_part(q->>'id','#',2) like 'auth%' then null else split_part(q->>'id','#',2) end,
      case when split_part(q->>'id','#',2) like 'auth%' then substr(split_part(q->>'id','#',2),5)::int else null end, false)) from jsonb_array_elements(v_missed) q);
  return app.open_session('retry', v_s.key, v_q);
end $$;

-- owner-only, second factor enforced: change a number the owner controls (daily goal, review cap).
create or replace function api.admin_set_setting(p_key text, p_value int) returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  if p_key not in ('daily_goal','review_cap') or p_value is null or p_value < 1 or p_value > 100 then raise exception 'bad setting' using errcode='22023'; end if;
  insert into app.settings(key,value,updated_by,updated_at) values(p_key,p_value,auth.uid(),now())
    on conflict(key) do update set value=excluded.value, updated_by=excluded.updated_by, updated_at=now();
end $$;

revoke all on all tables in schema app from anon, authenticated;
revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant usage on schema api to authenticated;
grant execute on all functions in schema api to authenticated;
