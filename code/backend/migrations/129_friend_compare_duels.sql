-- 129: comparing progress with a friend, and a one-to-one duel. Both need the same consent: two members who follow each
-- other. Following someone who does not follow back gives nothing — the server answers mutual=false and no numbers.
-- A duel is a 72-hour race on lessons finished, in the same window for both, computed from app.daily_activity.

create table if not exists app.duels(
  id bigserial primary key,
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  goal int not null check (goal between 1 and 50),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null default now() + interval '72 hours',
  status text not null default 'waiting' check (status in ('waiting','running','declined','done')),
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
alter table app.duels enable row level security;
create index if not exists duels_to on app.duels(to_user, status);
create index if not exists duels_from on app.duels(from_user, status);

create or replace function app.are_mutual(p_a uuid, p_b uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from app.follows where follower=p_a and followee=p_b)
     and exists(select 1 from app.follows where follower=p_b and followee=p_a);
$$;
revoke all on function app.are_mutual(uuid, uuid) from public, anon, authenticated;

create or replace function app.lessons_since(p_user uuid, p_from timestamptz) returns int language sql stable security definer set search_path='' as $$
  select coalesce(sum(d.lessons),0)::int from app.daily_activity d
  where d.user_id = p_user and d.day >= (p_from at time zone 'utc')::date;
$$;
revoke all on function app.lessons_since(uuid, timestamptz) from public, anon, authenticated;

create or replace function api.friend_compare(p_username text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); u uuid; v_me jsonb; v_them jsonb;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('friend_compare', 30);
  select id into u from app.profiles where lower(username)=lower(btrim(coalesce(p_username,''))) and coalesce(completed,false);
  if u is null or u = me then return jsonb_build_object('mutual', false); end if;
  if not app.are_mutual(me, u) then return jsonb_build_object('mutual', false); end if;
  v_me := jsonb_build_object(
    'name', coalesce(app.display_of(me)->>'name',''), 'level', app.my_level(me), 'streak', app.streak_of(me, false),
    'lessons', coalesce((select sum(d.lessons) from app.daily_activity d where d.user_id=me),0),
    'words', (select count(*) from app.word_mastery w where w.user_id=me and w.streak>=3),
    'badges', (select count(*) from app.user_badges b where b.user_id=me),
    'certs', (select count(*) from jsonb_array_elements(app.cert_all(me)->'levels') l where (l->>'eligible')::boolean));
  v_them := jsonb_build_object(
    'name', coalesce(app.display_of(u)->>'name',''), 'level', app.my_level(u), 'streak', app.streak_of(u, false),
    'lessons', coalesce((select sum(d.lessons) from app.daily_activity d where d.user_id=u),0),
    'words', (select count(*) from app.word_mastery w where w.user_id=u and w.streak>=3),
    'badges', (select count(*) from app.user_badges b where b.user_id=u),
    'certs', (select count(*) from jsonb_array_elements(app.cert_all(u)->'levels') l where (l->>'eligible')::boolean));
  return jsonb_build_object('mutual', true, 'me', v_me, 'them', v_them);
end $$;
revoke all on function api.friend_compare(text) from public, anon;
grant execute on function api.friend_compare(text) to authenticated;

create or replace function api.duel_send(p_username text, p_goal int) returns bigint language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); u uuid; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('duel_send', 10);
  if p_goal is null or p_goal < 1 or p_goal > 50 then raise exception 'bad goal' using errcode='22023'; end if;
  select id into u from app.profiles where lower(username)=lower(btrim(coalesce(p_username,''))) and coalesce(completed,false);
  if u is null or u = me then raise exception 'no such member' using errcode='22023'; end if;
  if not app.are_mutual(me, u) then raise exception 'mutual follow first' using errcode='42501'; end if;
  if exists(select 1 from app.duels where status in ('waiting','running')
     and ((from_user=me and to_user=u) or (from_user=u and to_user=me))) then
    raise exception 'duel already open' using errcode='22023';
  end if;
  insert into app.duels(from_user, to_user, goal) values (me, u, p_goal) returning id into v_id;
  perform app.notify(u, 'system', coalesce((select display_name from app.profiles where id=me),'?') || ' بعتلك تحدي.', 'duel:'||v_id);
  return v_id;
end $$;
revoke all on function api.duel_send(text, int) from public, anon;
grant execute on function api.duel_send(text, int) to authenticated;

create or replace function api.duel_answer(p_id bigint, p_ok boolean) returns void language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); d app.duels;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('duel_answer', 30);
  select * into d from app.duels where id=p_id for update;
  if d.id is null or d.to_user <> me or d.status <> 'waiting' then raise exception 'not yours' using errcode='42501'; end if;
  if p_ok then
    update app.duels set status='running', starts_at=now(), ends_at=now()+interval '72 hours' where id=p_id;
    perform app.notify(d.from_user, 'system', 'تحديك اتقبل. ٧٢ ساعة.', 'duel:'||p_id);
  else
    update app.duels set status='declined' where id=p_id;
  end if;
end $$;
revoke all on function api.duel_answer(bigint, boolean) from public, anon;
grant execute on function api.duel_answer(bigint, boolean) to authenticated;

create or replace function api.duels_mine() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('duels_mine', 60);
  return jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object(
      'id',d.id,'goal',d.goal,'status',d.status,'ends',d.ends_at,'mine',d.from_user=me,
      'them',app.display_of(case when d.from_user=me then d.to_user else d.from_user end),
      'my_lessons',app.lessons_since(me,d.starts_at),'their_lessons',app.lessons_since(case when d.from_user=me then d.to_user else d.from_user end,d.starts_at))
    order by d.created_at desc)
    from (select * from app.duels where (from_user=me or to_user=me) and status <> 'declined' order by created_at desc limit 20) d), '[]'::jsonb));
end $$;
revoke all on function api.duels_mine() from public, anon;
grant execute on function api.duels_mine() to authenticated;
