-- 048_kids_games_mode.sql — the owner's decision (relayed 4 Dec 12:36 AM, confirmed by him at 12:36): when the owner
-- approves a new kids account he also chooses that child's system: one with games enabled, or one without games.
-- The choice is stored on the account and read from the server only. Games themselves are postponed (phase 10), so
-- nothing plays yet; this column is what the game surfaces will check when they are built.
-- Idempotent.

alter table app.profiles add column if not exists kids_games boolean not null default true;

-- One place the game surfaces will ask: may this account see and play games? A non-kids account always may; a kids
-- account only when the owner chose games for it.
create or replace function app.kids_games_allowed(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select case when p.kids_mode then p.kids_games else true end from app.profiles p where p.id = p_user), false)
$$;

create or replace function api.me() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p app.profiles; rl text[];
begin
  select * into p from app.profiles where id=auth.uid();
  select coalesce(array_agg(role),'{}') into rl from app.roles where user_id=auth.uid();
  return jsonb_build_object('id',auth.uid(),'username',p.username,'display_name',p.display_name,'avatar_key',p.avatar_key,
    'country',p.country,'governorate',p.governorate,'hide_location',p.hide_location,'kids_mode',p.kids_mode,
    'completed',coalesce(p.completed,false),'roles',rl,
    'locked',app.kids_locked(auth.uid()),
    'lock_reason',case when app.kids_locked(auth.uid()) then 'kids_package' else null end,
    'kids_games',coalesce(p.kids_games,true));
end $$;

-- Approve now takes the system too. The two-argument version is dropped first: a new overload beside it would make the
-- call ambiguous. p_games true = the system with games, false = the system without games.
drop function if exists api.admin_kids_approve(bigint, text);
create or replace function api.admin_kids_approve(p_alert bigint, p_plan text default 'u18-50-1m', p_games boolean default true) returns jsonb language plpgsql security definer set search_path='' as $$
declare a app.owner_alerts; v_months int; v_plan text := btrim(coalesce(p_plan,'u18-50-1m')); v_games boolean := coalesce(p_games, true);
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
  update app.profiles set kids_games = v_games where id = a.user_id;
  update app.owner_alerts set handled_at = now() where id = p_alert;
  insert into app.mod_actions(actor, target_user, action, reason) values(auth.uid(), a.user_id, 'note',
    'kids signup approved, ' || v_plan || ', ' || case when v_games then 'with games' else 'without games' end);
  return jsonb_build_object('user', a.user_id, 'plan', v_plan, 'locked', app.kids_locked(a.user_id),
    'games', v_games, 'expires_at', (select expires_at from app.subscriptions where user_id = a.user_id));
end $$;

-- The owner can change the system later on the same account (a child who should not have games, or the reverse).
-- One account at a time, audited, no notification to the child.
create or replace function api.admin_kids_set_games(p_user uuid, p_games boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_kids boolean;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_kids_set_games', 60);
  select kids_mode into v_kids from app.profiles where id = p_user;
  if v_kids is null then raise exception 'unknown user' using errcode='22023'; end if;
  if not v_kids then raise exception 'not a kids account' using errcode='22023'; end if;
  update app.profiles set kids_games = coalesce(p_games, true) where id = p_user;
  insert into app.mod_actions(actor, target_user, action, reason) values(auth.uid(), p_user, 'note',
    'kids system changed to ' || case when coalesce(p_games,true) then 'with games' else 'without games' end);
  return jsonb_build_object('user', p_user, 'games', coalesce(p_games, true));
end $$;

revoke execute on function api.admin_kids_approve(bigint,text,boolean) from public, anon;
revoke execute on function api.admin_kids_set_games(uuid,boolean) from public, anon;
grant execute on function api.admin_kids_approve(bigint,text,boolean) to authenticated;
grant execute on function api.admin_kids_set_games(uuid,boolean) to authenticated;
