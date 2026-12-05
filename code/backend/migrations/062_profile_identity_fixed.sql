-- 062: complete_profile was an upsert, so it could be called again after onboarding. That let a member rename
-- themselves at will (taking a name a moderator or a classmate already knows, and freeing the old one) and, worse,
-- change their birth year, which is what decides kids mode: a twelve-year-old could set 1990 and step out of the
-- age policy that closes chat and public posting. The identity fields are now fixed once the profile is complete.
-- Display name, avatar, country, governorate and the location switch stay editable; kids mode only moves through the
-- owner's own path in 048.
create or replace function api.complete_profile(p_username text, p_display text, p_birth_year int, p_country text, p_gov text, p_hide boolean, p_avatar text) returns jsonb language plpgsql security definer set search_path='' as $$
declare age int; u text; v_kids boolean; v_was boolean; v_old app.profiles;
begin
  u := lower(coalesce(p_username,''));
  if u !~ '^[a-z][a-z0-9_]{2,19}$' then raise exception 'bad username'; end if;
  if p_birth_year is null or p_birth_year > extract(year from now())::int or p_birth_year < 1900 then raise exception 'bad birth year'; end if;
  age := extract(year from now())::int - p_birth_year;
  v_kids := age < 15;
  select * into v_old from app.profiles where id = auth.uid();
  v_was := coalesce(v_old.completed, false);
  if v_was then
    if v_old.username is distinct from u then raise exception 'username is fixed' using errcode='42501'; end if;
    if v_old.birth_year is distinct from p_birth_year then raise exception 'birth year is fixed' using errcode='42501'; end if;
    update app.profiles set display_name=p_display, avatar_key=p_avatar, country=upper(p_country), governorate=p_gov,
      hide_location=coalesce(p_hide,false) where id=auth.uid();
    return api.me();
  end if;
  insert into app.profiles(id,username,display_name,avatar_key,birth_year,country,governorate,hide_location,kids_mode,completed)
  values(auth.uid(),u,p_display,p_avatar,p_birth_year,upper(p_country),p_gov,coalesce(p_hide,false),v_kids,true);
  insert into app.roles(user_id,role) values(auth.uid(),'user') on conflict do nothing;
  if v_kids then
    insert into app.owner_alerts(kind,user_id,note) values('kids_signup', auth.uid(), 'a kids account registered: ' || u);
  end if;
  return api.me();
exception when unique_violation then raise exception 'username taken' using errcode='23505';
end $$;

revoke execute on function api.complete_profile(text,text,int,text,text,boolean,text) from public, anon;
grant execute on function api.complete_profile(text,text,int,text,text,boolean,text) to authenticated;
