-- 079: the premium look. A member with an active paid plan is marked premium by the server, and every place a member
-- appears carries the mark: the gold frame, the gold name, and the cover on the profile. The server decides who is
-- premium (an active subscription), never the page.

create or replace function app.is_premium(p_user uuid)
returns boolean language sql stable security definer set search_path to '' as $function$
  select exists(select 1 from app.subscriptions s
                where s.user_id = p_user and s.plan_code is not null and s.expires_at > now())
$function$;

-- every author object in the feed and the comments goes through display_of
create or replace function app.display_of(p_user uuid)
returns jsonb language sql stable security definer set search_path to '' as $function$
  select jsonb_build_object('username',p.username,'name',coalesce(p.display_name,p.username),
                            'avatar',p.avatar_key,'premium',app.is_premium(p.id))
  from app.profiles p where p.id=p_user
$function$;

create or replace function api.me()
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare p app.profiles; rl text[];
begin
  select * into p from app.profiles where id=auth.uid();
  select coalesce(array_agg(role),'{}') into rl from app.roles where user_id=auth.uid();
  return jsonb_build_object('id',auth.uid(),'username',p.username,'display_name',p.display_name,'avatar_key',p.avatar_key,
    'country',p.country,'governorate',p.governorate,'hide_location',p.hide_location,'kids_mode',p.kids_mode,
    'completed',coalesce(p.completed,false),'roles',rl,
    'locked',app.kids_locked(auth.uid()),
    'lock_reason',case when app.kids_locked(auth.uid()) then 'kids_package' else null end,
    'kids_games',coalesce(p.kids_games,true),
    'closed',app.is_closed(auth.uid()),
    'premium',app.is_premium(auth.uid()),
    'preview',app.preview_mode());
end $function$;

create or replace function api.public_profile(p_username text)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare p app.profiles; v_u uuid; v_role text := 'member'; v_level text; v_official boolean := false;
begin
  if p_username is null or trim(p_username) = '' or char_length(trim(p_username)) > 40 then
    return jsonb_build_object('found', false);
  end if;
  perform app.public_rate('profile:' || lower(trim(p_username)), 120);
  select * into p from app.profiles where lower(username) = lower(trim(p_username)) and coalesce(completed,false);
  if p.id is null then return jsonb_build_object('found', false); end if;
  v_u := p.id;
  if exists(select 1 from app.roles r where r.user_id = v_u and r.role = 'owner') then v_role := 'owner'; v_official := true;
  elsif exists(select 1 from app.roles r where r.user_id = v_u and r.role in ('admin','moderator')) then v_role := 'staff';
  end if;
  v_level := app.my_level(v_u);
  return jsonb_build_object(
    'found', true,
    'username', p.username,
    'display_name', p.display_name,
    'avatar_key', p.avatar_key,
    'level', v_level,
    'role', v_role,
    'official', v_official,
    'premium', app.is_premium(v_u),
    'bio', case when v_official then app.setting_text('founder_bio','') else '' end,
    'location_hidden', p.hide_location,
    'country', case when p.hide_location then null else p.country end,
    'governorate', case when p.hide_location then null else p.governorate end,
    'counters', jsonb_build_object(
      'streak', app.streak_of(v_u, false),
      'words', (select count(*) from app.word_mastery w where w.user_id = v_u and w.streak >= 3),
      'lessons', coalesce((select sum(d.lessons) from app.daily_activity d where d.user_id = v_u), 0),
      'answers', coalesce((select sum(s.total) from app.skill_points s where s.user_id = v_u), 0),
      'correct', coalesce((select sum(s.correct) from app.skill_points s where s.user_id = v_u), 0),
      'certificates', (select count(*) from jsonb_array_elements(app.cert_all(v_u)->'levels') l
                       where (l->>'eligible')::boolean)));
end $function$;

notify pgrst, 'reload schema';
