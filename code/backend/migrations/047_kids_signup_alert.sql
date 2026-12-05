-- 047_kids_signup_alert.sql — the owner's decision (relayed 4 Dec 12:35 AM): when a kids account registers, the owner
-- sees a notification in the panel with Approve and Cancel. Approve activates the kids package and lifts the lock.
-- Cancel only closes the notification: the account stays exactly as it is and stays locked; nothing is deleted, banned
-- or changed, and the owner can still grant the package later from the payment panel.
-- Idempotent.

-- the alert on registration: written once, when the profile is completed and the server puts the account in kids mode
create or replace function api.complete_profile(p_username text, p_display text, p_birth_year int, p_country text, p_gov text, p_hide boolean, p_avatar text) returns jsonb language plpgsql security definer set search_path='' as $$
declare age int; u text; v_kids boolean; v_was boolean;
begin
  u := lower(coalesce(p_username,''));
  if u !~ '^[a-z][a-z0-9_]{2,19}$' then raise exception 'bad username'; end if;
  if p_birth_year is null or p_birth_year > extract(year from now())::int or p_birth_year < 1900 then raise exception 'bad birth year'; end if;
  age := extract(year from now())::int - p_birth_year;
  v_kids := age < 15;
  select coalesce(completed, false) into v_was from app.profiles where id = auth.uid();
  insert into app.profiles(id,username,display_name,avatar_key,birth_year,country,governorate,hide_location,kids_mode,completed)
  values(auth.uid(),u,p_display,p_avatar,p_birth_year,upper(p_country),p_gov,coalesce(p_hide,false),v_kids,true)
  on conflict(id) do update set username=excluded.username,display_name=excluded.display_name,avatar_key=excluded.avatar_key,
    birth_year=excluded.birth_year,country=excluded.country,governorate=excluded.governorate,hide_location=excluded.hide_location,
    kids_mode=excluded.kids_mode,completed=true;
  insert into app.roles(user_id,role) values(auth.uid(),'user') on conflict do nothing;
  if v_kids and not coalesce(v_was, false) then
    insert into app.owner_alerts(kind,user_id,note) values('kids_signup', auth.uid(), 'a kids account registered: ' || u);
  end if;
  return api.me();
exception when unique_violation then raise exception 'username taken' using errcode='23505';
end $$;

-- the panel list: open kids signups first
create or replace function api.admin_kids_signups() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_kids_signups', 90);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'user', a.user_id, 'username', p.username, 'name', p.display_name,
      'at', a.created_at, 'handled', a.handled_at is not null,
      'locked', app.kids_locked(a.user_id),
      'plan', (select s.plan_code from app.subscriptions s where s.user_id = a.user_id))
      order by a.handled_at nulls first, a.id desc)
    from app.owner_alerts a left join app.profiles p on p.id = a.user_id
    where a.kind = 'kids_signup'), '[]'::jsonb);
end $$;

-- Approve: the kids package is granted on that account and the lock lifts. No order and no money: this is the owner's
-- own grant, and a real transfer can still be recorded later from the payment panel.
create or replace function api.admin_kids_approve(p_alert bigint, p_plan text default 'u18-50-1m') returns jsonb language plpgsql security definer set search_path='' as $$
declare a app.owner_alerts; v_months int; v_plan text := btrim(coalesce(p_plan,'u18-50-1m'));
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_kids_approve', 60);
  select * into a from app.owner_alerts where id = p_alert and kind = 'kids_signup';
  if not found then raise exception 'unknown alert' using errcode='22023'; end if;
  if a.handled_at is not null then raise exception 'already handled' using errcode='22023'; end if;
  select months into v_months from app.plans where code = v_plan and active and segment = 'under18';
  if v_months is null then raise exception 'unknown plan' using errcode='22023'; end if;
  insert into app.subscriptions(user_id,plan_code,started_at,expires_at,updated_at)
    values(a.user_id, v_plan, now(), now() + make_interval(months => v_months), now())
    on conflict(user_id) do update set plan_code = excluded.plan_code,
      expires_at = greatest(app.subscriptions.expires_at, now()) + make_interval(months => v_months), updated_at = now();
  update app.owner_alerts set handled_at = now() where id = p_alert;
  insert into app.mod_actions(actor, target_user, action, reason) values(auth.uid(), a.user_id, 'note', 'kids signup approved, ' || v_plan);
  return jsonb_build_object('user', a.user_id, 'plan', v_plan, 'locked', app.kids_locked(a.user_id),
    'expires_at', (select expires_at from app.subscriptions where user_id = a.user_id));
end $$;

-- Cancel: the notification closes and nothing else happens. The account stays locked and untouched.
create or replace function api.admin_kids_cancel(p_alert bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare a app.owner_alerts;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_kids_cancel', 60);
  select * into a from app.owner_alerts where id = p_alert and kind = 'kids_signup';
  if not found then raise exception 'unknown alert' using errcode='22023'; end if;
  if a.handled_at is not null then raise exception 'already handled' using errcode='22023'; end if;
  update app.owner_alerts set handled_at = now(), note = coalesce(note,'') || ' — cancelled by staff' where id = p_alert;
  insert into app.mod_actions(actor, target_user, action, reason) values(auth.uid(), a.user_id, 'note', 'kids signup cancelled, account left locked');
  return jsonb_build_object('user', a.user_id, 'locked', app.kids_locked(a.user_id));
end $$;

revoke execute on function api.admin_kids_signups() from public, anon;
revoke execute on function api.admin_kids_approve(bigint,text) from public, anon;
revoke execute on function api.admin_kids_cancel(bigint) from public, anon;
grant execute on function api.admin_kids_signups() to authenticated;
grant execute on function api.admin_kids_approve(bigint,text) to authenticated;
grant execute on function api.admin_kids_cancel(bigint) to authenticated;
