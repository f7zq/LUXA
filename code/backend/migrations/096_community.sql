-- 096: phase 6, the community layer. Interest clubs, the weekly discussion hour, the question of the day, a suggestion box
-- with voting, a welcome for new members, success stories, member of the month, honorary titles and the expert mark.
-- Everything a member can write goes through the database, which owns the limits, the moderation state and the display.
create table if not exists app.clubs(
  id bigserial primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,30}$'),
  name_ar text not null check (char_length(name_ar) between 2 and 40),
  name_en text not null check (char_length(name_en) between 2 and 40),
  about text check (about is null or char_length(about) <= 200),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  closed boolean not null default false
);
create table if not exists app.club_members(
  club_id bigint not null references app.clubs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create table if not exists app.discussions(
  id bigserial primary key,
  topic text not null check (char_length(topic) between 3 and 200),
  starts_at timestamptz not null,
  post_id bigint references app.posts(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists app.daily_questions(
  day date primary key,
  question text not null check (char_length(question) between 3 and 200),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 4),
  answer int not null check (answer between 0 and 3),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists app.daily_answers(
  day date not null references app.daily_questions(day) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  choice int not null check (choice between 0 and 3),
  at timestamptz not null default now(),
  primary key (day, user_id)
);
create table if not exists app.suggestions(
  id bigserial primary key,
  author uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 3 and 500),
  status text not null default 'new' check (status in ('new','seen','done','no')),
  created_at timestamptz not null default now()
);
create table if not exists app.suggestion_votes(
  suggestion_id bigint not null references app.suggestions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (suggestion_id, user_id)
);
create table if not exists app.success_stories(
  id bigserial primary key,
  author uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  body text not null check (char_length(body) between 20 and 1500),
  approved boolean not null default false,
  approved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists app.member_of_month(
  month date primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  note text check (note is null or char_length(note) <= 200),
  set_by uuid references auth.users(id) on delete set null,
  at timestamptz not null default now()
);
create table if not exists app.titles(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 40),
  granted_by uuid references auth.users(id) on delete set null,
  at timestamptz not null default now(),
  unique (user_id, title)
);
alter table app.profiles add column if not exists expert_in text check (expert_in is null or char_length(expert_in) between 2 and 30);

alter table app.clubs enable row level security; alter table app.club_members enable row level security;
alter table app.discussions enable row level security; alter table app.daily_questions enable row level security;
alter table app.daily_answers enable row level security; alter table app.suggestions enable row level security;
alter table app.suggestion_votes enable row level security; alter table app.success_stories enable row level security;
alter table app.member_of_month enable row level security; alter table app.titles enable row level security;

insert into app.settings(key,value) values ('club_max_members',500) on conflict do nothing;

create or replace function api.clubs_list() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('clubs_list', 60);
  return coalesce((select jsonb_agg(jsonb_build_object('slug',c.slug,'name_ar',c.name_ar,'name_en',c.name_en,'about',c.about,
      'members',(select count(*) from app.club_members m where m.club_id=c.id),
      'joined',exists(select 1 from app.club_members m where m.club_id=c.id and m.user_id=me),
      'closed',c.closed) order by (select count(*) from app.club_members m where m.club_id=c.id) desc, c.id)
    from app.clubs c), '[]'::jsonb);
end $$;

create or replace function api.club_join(p_slug text) returns int language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); c app.clubs; n int; cap int := app.setting('club_max_members',500);
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('club_join', 20);
  select * into c from app.clubs where slug=p_slug and not closed;
  if c.id is null then raise exception 'unknown club' using errcode='22023'; end if;
  select count(*) into n from app.club_members where club_id=c.id;
  if n >= cap and not exists(select 1 from app.club_members where club_id=c.id and user_id=me) then
    raise exception 'club is full' using errcode='54000';
  end if;
  insert into app.club_members(club_id,user_id) values(c.id,me) on conflict do nothing;
  return (select count(*) from app.club_members where club_id=c.id);
end $$;

create or replace function api.club_leave(p_slug text) returns int language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); c app.clubs;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('club_leave', 20);
  select * into c from app.clubs where slug=p_slug;
  if c.id is null then raise exception 'unknown club' using errcode='22023'; end if;
  delete from app.club_members where club_id=c.id and user_id=me;
  return (select count(*) from app.club_members where club_id=c.id);
end $$;

create or replace function api.discussion_current() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); d app.discussions;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('discussion_current', 60);
  select * into d from app.discussions where starts_at <= now() + interval '7 days' order by starts_at limit 1;
  if d.id is null then return 'null'::jsonb; end if;
  return jsonb_build_object('topic',d.topic,'starts_at',d.starts_at,'live',d.starts_at <= now(),
    'post_id',d.post_id,'comments',(select count(*) from app.comments c where c.post_id=d.post_id));
end $$;

create or replace function api.daily_question() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); q app.daily_questions; v int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('daily_question', 60);
  select * into q from app.daily_questions where day=(now() at time zone 'utc')::date;
  if q.day is null then return 'null'::jsonb; end if;
  select choice into v from app.daily_answers where day=q.day and user_id=me;
  return jsonb_build_object('day',q.day,'question',q.question,'options',q.options,'my_choice',v,
    'answer',case when v is null then null else q.answer end,
    'counts',case when v is null then null else coalesce((select jsonb_object_agg(choice::text,n) from (select choice,count(*) n from app.daily_answers where day=q.day group by choice) x),'{}'::jsonb) end);
end $$;

create or replace function api.daily_answer(p_choice int) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); q app.daily_questions;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('daily_answer', 20);
  if p_choice is null or p_choice < 0 or p_choice > 3 then raise exception 'bad choice' using errcode='22023'; end if;
  select * into q from app.daily_questions where day=(now() at time zone 'utc')::date;
  if q.day is null then raise exception 'no question today' using errcode='22023'; end if;
  insert into app.daily_answers(day,user_id,choice) values(q.day,me,p_choice) on conflict (day,user_id) do nothing;
  return api.daily_question();
end $$;

create or replace function api.suggestions_list() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('suggestions_list', 60);
  return coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'body',s.body,'status',s.status,'at',s.created_at,
      'mine',s.author=me,'author',app.display_of(s.author),
      'votes',(select count(*) from app.suggestion_votes v where v.suggestion_id=s.id),
      'voted',exists(select 1 from app.suggestion_votes v where v.suggestion_id=s.id and v.user_id=me)) order by (select count(*) from app.suggestion_votes v where v.suggestion_id=s.id) desc, s.id desc)
    from (select * from app.suggestions order by created_at desc limit 50) s), '[]'::jsonb);
end $$;

create or replace function api.suggestion_add(p_body text) returns bigint language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v text; n int; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('suggestion_add', 5);
  v := btrim(coalesce(p_body,''));
  if char_length(v) not between 3 and 500 then raise exception 'bad body' using errcode='22023'; end if;
  select count(*) into n from app.suggestions where author=me and created_at > now() - interval '1 day';
  if n >= 3 then raise exception 'daily suggestion limit' using errcode='54000'; end if;
  insert into app.suggestions(author,body) values(me,v) returning id into v_id;
  return v_id;
end $$;

create or replace function api.suggestion_vote(p_id bigint) returns int language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('suggestion_vote', 30);
  if not exists(select 1 from app.suggestions where id=p_id) then raise exception 'unknown suggestion' using errcode='22023'; end if;
  insert into app.suggestion_votes(suggestion_id,user_id) values(p_id,me) on conflict do nothing;
  return (select count(*) from app.suggestion_votes where suggestion_id=p_id);
end $$;

create or replace function api.suggestion_unvote(p_id bigint) returns int language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('suggestion_unvote', 30);
  delete from app.suggestion_votes where suggestion_id=p_id and user_id=me;
  return (select count(*) from app.suggestion_votes where suggestion_id=p_id);
end $$;

create or replace function api.stories_list() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('stories_list', 60);
  return coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'body',s.body,'at',s.created_at,
      'author',app.display_of(s.author),'approved',s.approved,'mine',s.author=me) order by s.created_at desc)
    from (select * from app.success_stories where approved or author=me order by created_at desc limit 30) s), '[]'::jsonb);
end $$;

create or replace function api.story_add(p_title text, p_body text) returns bigint language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_t text; v_b text; n int; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('story_add', 5);
  v_t := btrim(coalesce(p_title,'')); v_b := btrim(coalesce(p_body,''));
  if char_length(v_t) not between 3 and 80 then raise exception 'bad title' using errcode='22023'; end if;
  if char_length(v_b) not between 20 and 1500 then raise exception 'bad body' using errcode='22023'; end if;
  select count(*) into n from app.success_stories where author=me and created_at > now() - interval '7 days';
  if n >= 1 then raise exception 'one story a week' using errcode='54000'; end if;
  insert into app.success_stories(author,title,body) values(me,v_t,v_b) returning id into v_id;
  return v_id;
end $$;

create or replace function api.member_of_month() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); m app.member_of_month;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('member_of_month', 60);
  select * into m from app.member_of_month order by month desc limit 1;
  if m.month is null then return 'null'::jsonb; end if;
  return jsonb_build_object('month',m.month,'member',app.display_of(m.user_id),'note',m.note);
end $$;

create or replace function api.profile_extras(p_username text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare u uuid;
begin
  perform app.public_rate('extras:'||lower(coalesce(p_username,'')), 120);
  select id into u from app.profiles where lower(username)=lower(btrim(coalesce(p_username,''))) and coalesce(completed,false);
  if u is null then return jsonb_build_object('found',false); end if;
  return jsonb_build_object('found',true,
    'status_line',(select status_line from app.profiles where id=u),
    'expert_in',(select expert_in from app.profiles where id=u),
    'titles',coalesce((select jsonb_agg(t.title order by t.at) from app.titles t where t.user_id=u),'[]'::jsonb),
    'trophies',coalesce((select jsonb_agg(jsonb_build_object('place',b.place,'at',b.at) order by b.at desc)
      from (select * from app.medals where user_id=u order by at desc limit 12) b),'[]'::jsonb),
    'badges',coalesce((select jsonb_agg(b.code order by b.at desc) from (select * from app.user_badges where user_id=u order by at desc limit 20) b),'[]'::jsonb),
    'member_of_month',(select to_char(m.month,'YYYY-MM') from app.member_of_month m where m.user_id=u order by m.month desc limit 1),
    'daily_goal',jsonb_build_object('target',app.setting('daily_goal',3),
      'done',coalesce((select d.lessons from app.daily_activity d where d.user_id=u and d.day=(now() at time zone 'utc')::date),0)));
end $$;

create or replace function app.welcome_member() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if coalesce(new.completed,false) and not coalesce(old.completed,false) then
    -- app.notify skips the caller himself, and here the caller is the new member, so the welcome is written directly.
    insert into app.notifications(user_id,kind,body,ref) values(new.id,'system','أهلًا بيك في LUXA. ابدأ من مركز التدريب وحدد هدفك اليومي.','start');
  end if;
  return null;
end $$;
drop trigger if exists welcome_member_t on app.profiles;
create trigger welcome_member_t after update on app.profiles for each row execute function app.welcome_member();

create or replace function api.admin_community_set(p_kind text, p_a text, p_b text default null, p_user uuid default null) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_community_set', 30);
  if p_kind='club' then
    if p_a !~ '^[a-z0-9-]{3,30}$' or char_length(coalesce(p_b,'')) not between 2 and 40 then raise exception 'bad club' using errcode='22023'; end if;
    insert into app.clubs(slug,name_ar,name_en,created_by) values(p_a,p_b,p_b,me) on conflict (slug) do update set name_ar=excluded.name_ar;
  elsif p_kind='discussion' then
    if char_length(coalesce(p_a,'')) not between 3 and 200 then raise exception 'bad topic' using errcode='22023'; end if;
    insert into app.discussions(topic,starts_at,created_by) values(p_a, now() + interval '7 days', me);
  elsif p_kind='story' then
    update app.success_stories set approved=true, approved_by=me where id=p_a::bigint;
  elsif p_kind='month' then
    if p_user is null then raise exception 'no member' using errcode='22023'; end if;
    insert into app.member_of_month(month,user_id,note,set_by) values(date_trunc('month',now())::date,p_user,left(coalesce(p_b,''),200),me)
      on conflict (month) do update set user_id=excluded.user_id, note=excluded.note, set_by=excluded.set_by, at=now();
  elsif p_kind='title' then
    if p_user is null or char_length(coalesce(p_a,'')) not between 2 and 40 then raise exception 'bad title' using errcode='22023'; end if;
    insert into app.titles(user_id,title,granted_by) values(p_user,p_a,me) on conflict do nothing;
  elsif p_kind='expert' then
    if p_user is null then raise exception 'no member' using errcode='22023'; end if;
    update app.profiles set expert_in=nullif(left(coalesce(p_a,''),30),'') where id=p_user;
  else
    raise exception 'bad kind' using errcode='22023';
  end if;
  perform app.log_admin('community_'||p_kind, coalesce(p_user::text, left(coalesce(p_a,''),60)), left(coalesce(p_b,''),80));
end $$;

create or replace function api.admin_question_set(p_question text, p_options text[], p_answer int) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_question_set', 20);
  if char_length(coalesce(p_question,'')) not between 3 and 200 then raise exception 'bad question' using errcode='22023'; end if;
  if p_options is null or array_length(p_options,1) not between 2 and 4 then raise exception 'bad options' using errcode='22023'; end if;
  if p_answer is null or p_answer < 0 or p_answer >= array_length(p_options,1) then raise exception 'bad answer' using errcode='22023'; end if;
  insert into app.daily_questions(day,question,options,answer,created_by)
    values((now() at time zone 'utc')::date, p_question, to_jsonb(p_options), p_answer, auth.uid())
    on conflict (day) do update set question=excluded.question, options=excluded.options, answer=excluded.answer;
  perform app.log_admin('community_question', left(p_question,60), null);
end $$;

revoke all on function app.welcome_member() from public, anon, authenticated;
revoke all on function api.clubs_list(), api.club_join(text), api.club_leave(text), api.discussion_current(),
  api.daily_question(), api.daily_answer(int), api.suggestions_list(), api.suggestion_add(text), api.suggestion_vote(bigint),
  api.suggestion_unvote(bigint), api.stories_list(), api.story_add(text,text), api.member_of_month(), api.profile_extras(text),
  api.admin_community_set(text,text,text,uuid), api.admin_question_set(text,text[],int) from public, anon;
grant execute on function api.clubs_list(), api.club_join(text), api.club_leave(text), api.discussion_current(),
  api.daily_question(), api.daily_answer(int), api.suggestions_list(), api.suggestion_add(text), api.suggestion_vote(bigint),
  api.suggestion_unvote(bigint), api.stories_list(), api.story_add(text,text), api.member_of_month(), api.profile_extras(text),
  api.admin_community_set(text,text,text,uuid), api.admin_question_set(text,text[],int) to authenticated;
notify pgrst, 'reload schema';
