-- 140: the live squad. Each Cairo day everyone gets the word of the day, writes one sentence with it, then votes for a favourite.
-- The server picks the word, checks the sentence (must use the word, banned words, length), allows one sentence and one vote a day,
-- and builds the robot's example from the stored vocabulary example. Other sentences are shown only after you have written yours.

create table if not exists app.squad_sentences(
  day date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 5 and 140),
  created_at timestamptz not null default now(),
  primary key (day, user_id)
);
create table if not exists app.squad_votes(
  day date not null,
  voter uuid not null references auth.users(id) on delete cascade,
  author uuid not null references auth.users(id) on delete cascade,
  primary key (day, voter)
);
alter table app.squad_sentences enable row level security;
alter table app.squad_votes enable row level security;

create or replace function app.word_for_day(p_day text) returns app.learn_content language sql stable security definer set search_path='' as $$
  select * from app.learn_content where ctype='vocabulary' and payload ? 'word' order by md5(item_id||p_day) limit 1
$$;
revoke all on function app.word_for_day(text) from public, anon, authenticated;

create or replace function api.word_of_day() returns jsonb language plpgsql security definer set search_path='' as $$
declare d text := ((now() at time zone 'Africa/Cairo')::date)::text; r app.learn_content;
begin
  perform app.public_rate('wotd',5000);
  select * into r from app.word_for_day(d);
  if r.item_id is null then return jsonb_build_object('found',false); end if;
  return jsonb_build_object('found',true,'word',r.payload->>'word','ar',r.payload->>'ar','ipa',r.payload->>'ipa','example',r.payload->'ex'->>'en','level',r.level);
end $$;

create or replace function api.squad_today() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_uid uuid := auth.uid(); v_day date := (now() at time zone 'Africa/Cairo')::date; r app.learn_content; v_mine text; v_vote uuid;
begin
  if v_uid is null then raise exception 'auth' using errcode='42501'; end if;
  perform app.rate_limit('squad_read', 120);
  select * into r from app.word_for_day(v_day::text);
  if r.item_id is null then return jsonb_build_object('found',false); end if;
  select body into v_mine from app.squad_sentences where day=v_day and user_id=v_uid;
  select author into v_vote from app.squad_votes where day=v_day and voter=v_uid;
  return jsonb_build_object('found',true,'word',r.payload->>'word','ar',r.payload->>'ar','ipa',r.payload->>'ipa',
    'bot',r.payload->'ex'->>'en','mine',v_mine,'writers',(select count(*) from app.squad_sentences where day=v_day),
    'items',case when v_mine is null then '[]'::jsonb else coalesce((select jsonb_agg(j order by (j->>'votes')::int desc, j->>'body') from (
      select jsonb_build_object('username',p.username,'name',coalesce(p.display_name,p.username),'body',s.body,'mine',s.user_id=v_uid,
        'voted',s.user_id=v_vote,'votes',(select count(*) from app.squad_votes v where v.day=v_day and v.author=s.user_id)) j
      from app.squad_sentences s join app.profiles p on p.id=s.user_id
      where s.day=v_day and not exists (select 1 from app.chat_blocks b where b.blocker=v_uid and b.blocked=s.user_id)
      order by s.created_at desc limit 50) q),'[]'::jsonb) end);
end $$;

create or replace function api.squad_submit(p_text text) returns void language plpgsql volatile security definer set search_path='' as $$
declare v_uid uuid := auth.uid(); v_day date := (now() at time zone 'Africa/Cairo')::date; r app.learn_content; v_t text := btrim(coalesce(p_text,''));
begin
  if v_uid is null then raise exception 'auth' using errcode='42501'; end if;
  if exists (select 1 from app.profiles where id=v_uid and kids_mode) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('squad_submit', 20);
  if char_length(v_t) < 5 or char_length(v_t) > 140 then raise exception 'bad sentence' using errcode='22023'; end if;
  select * into r from app.word_for_day(v_day::text);
  if r.item_id is null then raise exception 'no word' using errcode='22023'; end if;
  if v_t !~* ('\m' || regexp_replace(r.payload->>'word','[^a-zA-Z '' -]','','g') || '\M') then raise exception 'word missing' using errcode='22023'; end if;
  perform app.reject_banned(v_t);
  if exists (select 1 from app.squad_sentences where day=v_day and user_id=v_uid) then raise exception 'already sent' using errcode='22023'; end if;
  insert into app.squad_sentences(day,user_id,body) values(v_day,v_uid,v_t);
  delete from app.squad_sentences where day < v_day - 30;
  delete from app.squad_votes where day < v_day - 30;
end $$;

create or replace function api.squad_vote(p_username text) returns void language plpgsql volatile security definer set search_path='' as $$
declare v_uid uuid := auth.uid(); v_day date := (now() at time zone 'Africa/Cairo')::date; v_a uuid;
begin
  if v_uid is null then raise exception 'auth' using errcode='42501'; end if;
  perform app.rate_limit('squad_vote', 60);
  if not exists (select 1 from app.squad_sentences where day=v_day and user_id=v_uid) then raise exception 'write first' using errcode='22023'; end if;
  select s.user_id into v_a from app.squad_sentences s join app.profiles p on p.id=s.user_id where s.day=v_day and p.username=lower(btrim(p_username));
  if v_a is null or v_a = v_uid then raise exception 'bad vote' using errcode='22023'; end if;
  insert into app.squad_votes(day,voter,author) values(v_day,v_uid,v_a) on conflict(day,voter) do update set author=excluded.author;
end $$;

revoke all on function api.squad_today(), api.squad_submit(text), api.squad_vote(text) from public, anon;
grant execute on function api.squad_today(), api.squad_submit(text), api.squad_vote(text) to authenticated;
grant execute on function api.word_of_day() to anon, authenticated;
