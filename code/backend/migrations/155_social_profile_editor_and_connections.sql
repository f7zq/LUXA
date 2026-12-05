-- 155: member-owned public profile details and safe follower/following lists.
-- Public profile data remains deliberately small; private account and payment fields are never returned.

alter table app.profiles
  add column if not exists bio text not null default '';

alter table app.profiles drop constraint if exists profiles_bio_length_check;
alter table app.profiles add constraint profiles_bio_length_check
  check (char_length(bio) <= 300);

create or replace function api.public_profile(p_username text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p app.profiles; v_role text := 'member'; v_official boolean := false; v_level text;
begin
  if p_username is null or btrim(p_username) = '' or char_length(btrim(p_username)) > 40 then
    return jsonb_build_object('found',false);
  end if;
  perform app.public_rate('profile:' || lower(btrim(p_username)), 120);
  select * into p from app.profiles
   where lower(username)=lower(btrim(p_username))
     and coalesce(completed,false)
     and not app.is_closed(id)
     and not exists(select 1 from app.user_standing us where us.user_id=app.profiles.id and us.banned_at is not null);
  if p.id is null then return jsonb_build_object('found',false); end if;
  if exists(select 1 from app.roles r where r.user_id=p.id and r.role='owner') then
    v_role := 'owner'; v_official := true;
  elsif exists(select 1 from app.roles r where r.user_id=p.id and r.role in ('admin','moderator')) then
    v_role := 'staff';
  end if;
  v_level := app.my_level(p.id);
  return jsonb_build_object(
    'found',true,
    'username',p.username,
    'display_name',p.display_name,
    'avatar_key',p.avatar_key,
    'joined_at',p.created_at,
    'level',v_level,
    'role',v_role,
    'official',v_official,
    'premium',app.is_premium(p.id),
    'bio',case when v_official and coalesce(p.bio,'')='' then app.setting_text('founder_bio','') else coalesce(p.bio,'') end,
    'location_hidden',p.hide_location,
    'country',case when p.hide_location then null else p.country end,
    'governorate',case when p.hide_location then null else p.governorate end,
    'counters',jsonb_build_object(
      'streak',app.streak_of(p.id,false),
      'words',(select count(*) from app.word_mastery w where w.user_id=p.id and w.streak>=3),
      'lessons',coalesce((select sum(d.lessons) from app.daily_activity d where d.user_id=p.id),0),
      'answers',coalesce((select sum(s.total) from app.skill_points s where s.user_id=p.id),0),
      'correct',coalesce((select sum(s.correct) from app.skill_points s where s.user_id=p.id),0),
      'certificates',(select count(*) from jsonb_array_elements(app.cert_all(p.id)->'levels') l where (l->>'eligible')::boolean)
    )
  );
end $$;

create or replace function api.profile_update(p_display_name text, p_bio text, p_hide_location boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_name text := btrim(coalesce(p_display_name,'')); v_bio text := btrim(coalesce(p_bio,''));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('profile_update',12);
  if char_length(v_name) not between 2 and 40 then raise exception 'bad display name' using errcode='22023'; end if;
  if char_length(v_bio)>300 then raise exception 'bio too long' using errcode='22023'; end if;
  if p_hide_location is null then raise exception 'privacy choice required' using errcode='22023'; end if;
  if app.is_closed(me) then raise exception 'account closed' using errcode='42501'; end if;
  update app.profiles set display_name=v_name, bio=v_bio, hide_location=p_hide_location where id=me and coalesce(completed,false);
  if not found then raise exception 'profile unavailable' using errcode='42501'; end if;
  return jsonb_build_object('display_name',v_name,'bio',v_bio,'location_hidden',p_hide_location);
end $$;


create or replace function api.follow_set(p_username text, p_on boolean) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); t uuid;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if p_username is null or p_username !~ '^[a-z][a-z0-9_]{2,19}$' or p_on is null then
    raise exception 'bad target' using errcode='22023';
  end if;
  perform app.rate_limit('follow',30);
  if not exists(select 1 from app.profiles where id=me and coalesce(completed,false)) then
    raise exception 'profile incomplete' using errcode='42501';
  end if;
  select id into t from app.profiles where lower(username)=lower(p_username);
  if t is null or t=me then raise exception 'bad target' using errcode='22023'; end if;
  if p_on then
    if not exists(select 1 from app.profiles p where p.id=t and coalesce(p.completed,false) and not app.is_closed(p.id))
       or exists(select 1 from app.user_standing us where us.user_id=t and us.banned_at is not null) then
      raise exception 'bad target' using errcode='22023';
    end if;
    insert into app.follows(follower,followee) values(me,t) on conflict do nothing;
    if found then
      perform app.notify(t,'follow',coalesce((select display_name from app.profiles where id=me),'?'),'u:'||(select username from app.profiles where id=me));
    end if;
  else
    delete from app.follows where follower=me and followee=t;
  end if;
end $$;

create or replace function api.profile_connections(p_username text, p_kind text, p_after text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid; v_me uuid := auth.uid(); v_total int; v_items jsonb; v_has_more boolean; v_next text;
begin
  if p_username is null or btrim(p_username)='' or char_length(btrim(p_username))>40 then
    return jsonb_build_object('found',false,'items','[]'::jsonb,'total',0,'has_more',false);
  end if;
  if p_kind is null or p_kind not in ('followers','following') then raise exception 'bad connection kind' using errcode='22023'; end if;
  if p_after is not null and p_after !~ '^[a-z][a-z0-9_]{2,19}$' then raise exception 'bad cursor' using errcode='22023'; end if;
  perform app.public_rate('profile-connections:' || lower(btrim(p_username)),60);
  select id into v_user from app.profiles
   where lower(username)=lower(btrim(p_username)) and coalesce(completed,false)
     and not app.is_closed(id)
     and not exists(select 1 from app.user_standing us where us.user_id=app.profiles.id and us.banned_at is not null);
  if v_user is null then return jsonb_build_object('found',false,'items','[]'::jsonb,'total',0,'has_more',false); end if;

  if p_kind='followers' then
    select count(*)::int into v_total from app.follows f join app.profiles p on p.id=f.follower
     where f.followee=v_user and coalesce(p.completed,false) and not app.is_closed(p.id)
       and not exists(select 1 from app.user_standing us where us.user_id=p.id and us.banned_at is not null);
  else
    select count(*)::int into v_total from app.follows f join app.profiles p on p.id=f.followee
     where f.follower=v_user and coalesce(p.completed,false) and not app.is_closed(p.id)
       and not exists(select 1 from app.user_standing us where us.user_id=p.id and us.banned_at is not null);
  end if;

  with members as (
    select p.id,p.username,p.display_name,p.avatar_key
      from app.follows f join app.profiles p on p.id=case when p_kind='followers' then f.follower else f.followee end
     where (p_kind='followers' and f.followee=v_user or p_kind='following' and f.follower=v_user)
       and coalesce(p.completed,false) and not app.is_closed(p.id)
       and not exists(select 1 from app.user_standing us where us.user_id=p.id and us.banned_at is not null)
       and (p_after is null or lower(p.username)>lower(p_after))
     order by lower(p.username) limit 21
  ), numbered as (
    select m.*, row_number() over(order by lower(m.username)) as rn from members m
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'username',n.username,'name',coalesce(n.display_name,n.username),'avatar',n.avatar_key,
      'premium',app.is_premium(n.id),
      'i_follow',case when v_me is null then false else exists(select 1 from app.follows f2 where f2.follower=v_me and f2.followee=n.id) end
    ) order by lower(n.username)) filter(where n.rn<=20),'[]'::jsonb),
    coalesce(bool_or(n.rn=21),false),
    (array_agg(n.username order by n.rn) filter(where n.rn=20))[1]
    into v_items,v_has_more,v_next from numbered n;

  return jsonb_build_object('found',true,'items',v_items,'total',v_total,'has_more',v_has_more,'next_cursor',v_next);
end $$;

revoke all on function api.profile_update(text,text,boolean) from public, anon;
revoke all on function api.profile_connections(text,text,text) from public;
revoke all on function api.follow_set(text,boolean) from public, anon;
grant execute on function api.profile_update(text,text,boolean) to authenticated;
grant execute on function api.profile_connections(text,text,text) to anon, authenticated;
grant execute on function api.follow_set(text,boolean) to authenticated;
notify pgrst, 'reload schema';
