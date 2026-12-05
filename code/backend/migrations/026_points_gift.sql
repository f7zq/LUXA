-- 026_points_gift.sql — phase 9: the owner and admins gift or revoke points and badges from the panel.
-- Points are still minted only inside app.* (never by anything the browser sends): a gift is an app.gift_xp row of kind 'bonus',
-- a revoke is a negative 'adjust' row that can never take a member below zero. Every move is written to the moderation log.
-- Idempotent.

-- xp_log: 'adjust' carries the negative rows, so a revoke is a real ledger entry instead of a rewrite of history.
alter table app.xp_log drop constraint if exists xp_log_kind_check;
alter table app.xp_log drop constraint if exists xp_log_amount_check;
alter table app.xp_log add constraint xp_log_kind_check check (kind in ('lesson','unit','mastered','treasure','bonus','adjust'));
alter table app.xp_log add constraint xp_log_amount_check check (
  (kind = 'adjust' and amount between -1000 and -1) or (kind <> 'adjust' and amount between 1 and 1000));

-- The daily cap counts real activity only: a staff gift or a take-back never blocks the lessons a member can still earn today.
create or replace function app.award_xp(p_user uuid, p_kind text, p_base int) returns int language plpgsql security definer set search_path='' as $$
declare amt int := p_base; cap int := app.setting('xp_daily_cap',300); got int;
begin
  if p_base <= 0 then return 0; end if;
  if extract(epoch from now()) < app.setting('xp_boost_until',0) then amt := amt * 2; end if;
  if p_kind <> 'treasure' then
    select coalesce(sum(amount),0) into got from app.xp_log
      where user_id=p_user and day=(now() at time zone 'Africa/Cairo')::date and kind not in ('treasure','bonus','adjust');
    amt := least(amt, greatest(cap - got, 0));
  end if;
  if amt <= 0 then return 0; end if;
  insert into app.xp_log(user_id,kind,amount) values(p_user,p_kind,amt);
  perform app.check_badges(p_user);
  return amt;
end $$;

-- A gift ignores the daily cap on purpose: it is a staff decision, not farming.
create or replace function app.gift_xp(p_user uuid, p_amount int) returns int language plpgsql security definer set search_path='' as $$
declare amt int := least(greatest(coalesce(p_amount,0),0),1000);
begin
  if amt <= 0 then return 0; end if;
  insert into app.xp_log(user_id,kind,amount) values(p_user,'bonus',amt);
  perform app.check_badges(p_user);
  return amt;
end $$;

-- A revoke takes back at most what the member has, and never more than one ledger row can hold.
create or replace function app.revoke_xp(p_user uuid, p_amount int) returns int language plpgsql security definer set search_path='' as $$
declare left_over int := greatest(app.xp_total(p_user),0); take int;
begin
  if coalesce(p_amount,0) <= 0 or left_over <= 0 then return 0; end if;
  take := least(p_amount, left_over, 1000);
  insert into app.xp_log(user_id,kind,amount) values(p_user,'adjust',-take);
  return take;
end $$;

-- The panel's view of one member: points, level, streak and badges.
create or replace function api.admin_points_state(p_user uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare xp int;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_points_state', 120);
  if p_user is null or not exists (select 1 from app.profiles where id=p_user) then
    raise exception 'no such user' using errcode='22023';
  end if;
  xp := app.xp_total(p_user);
  return jsonb_build_object(
    'id', p_user,
    'username', (select username from app.profiles where id=p_user),
    'name', (select coalesce(display_name, username) from app.profiles where id=p_user),
    'xp', xp, 'level', app.level_of(xp), 'streak', app.streak_of(p_user),
    'badges', coalesce((select jsonb_agg(code order by at) from app.user_badges where user_id=p_user), '[]'::jsonb));
end $$;

create or replace function api.admin_gift_points(p_user uuid, p_amount int, p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); got int; xp int;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_points_gift', 60);
  if p_user is null or not exists (select 1 from app.profiles where id=p_user) then
    raise exception 'no such user' using errcode='22023';
  end if;
  if p_amount is null or p_amount < 1 or p_amount > 1000 then raise exception 'bad amount' using errcode='22023'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 2 or char_length(p_reason) > 200 then
    raise exception 'bad reason' using errcode='22023';
  end if;
  got := app.gift_xp(p_user, p_amount);
  insert into app.mod_actions(actor,target_user,action,reason)
    values(me, p_user, 'gift_points', left('+' || got || ': ' || btrim(p_reason), 500));
  xp := app.xp_total(p_user);
  return jsonb_build_object('given', got, 'xp', xp, 'level', app.level_of(xp));
end $$;

create or replace function api.admin_revoke_points(p_user uuid, p_amount int, p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); took int; xp int;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_points_revoke', 60);
  if p_user is null or not exists (select 1 from app.profiles where id=p_user) then
    raise exception 'no such user' using errcode='22023';
  end if;
  if p_amount is null or p_amount < 1 or p_amount > 1000 then raise exception 'bad amount' using errcode='22023'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 2 or char_length(p_reason) > 200 then
    raise exception 'bad reason' using errcode='22023';
  end if;
  took := app.revoke_xp(p_user, p_amount);
  if took = 0 then raise exception 'nothing to revoke' using errcode='22023'; end if;
  insert into app.mod_actions(actor,target_user,action,reason)
    values(me, p_user, 'revoke_points', left('-' || took || ': ' || btrim(p_reason), 500));
  xp := app.xp_total(p_user);
  return jsonb_build_object('taken', took, 'xp', xp, 'level', app.level_of(xp));
end $$;

create or replace function api.admin_gift_badge(p_user uuid, p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_code text := lower(btrim(coalesce(p_code,'')));
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_badge_gift', 60);
  if p_user is null or not exists (select 1 from app.profiles where id=p_user) then
    raise exception 'no such user' using errcode='22023';
  end if;
  if v_code !~ '^[a-z0-9_]{2,30}$' then raise exception 'bad code' using errcode='22023'; end if;
  insert into app.user_badges(user_id, code) values(p_user, v_code) on conflict do nothing;
  if found then
    insert into app.mod_actions(actor,target_user,action,reason)
      values(me, p_user, 'gift_badge', left('badge ' || v_code, 500));
  end if;
  return jsonb_build_object('code', v_code, 'given', found,
    'badges', coalesce((select jsonb_agg(b.code order by b.at) from app.user_badges b where b.user_id=p_user), '[]'::jsonb));
end $$;

create or replace function api.admin_revoke_badge(p_user uuid, p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_code text := lower(btrim(coalesce(p_code,'')));
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_badge_revoke', 60);
  if p_user is null or not exists (select 1 from app.profiles where id=p_user) then
    raise exception 'no such user' using errcode='22023';
  end if;
  if v_code !~ '^[a-z0-9_]{2,30}$' then raise exception 'bad code' using errcode='22023'; end if;
  delete from app.user_badges where user_id=p_user and code=v_code;
  if found then
    insert into app.mod_actions(actor,target_user,action,reason)
      values(me, p_user, 'revoke_badge', left('badge ' || v_code, 500));
  end if;
  return jsonb_build_object('code', v_code, 'revoked', found,
    'badges', coalesce((select jsonb_agg(b.code order by b.at) from app.user_badges b where b.user_id=p_user), '[]'::jsonb));
end $$;

-- A take-back is not activity: it must not eat today's cap or show up as earned today.
create or replace function api.points_me() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); xp int; lv int; today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  xp := app.xp_total(me); lv := app.level_of(xp);
  return jsonb_build_object('xp',xp,'level',lv,'level_from',((lv-1)^2*50)::int,'level_to',(lv^2*50)::int,
    'today',(select coalesce(sum(amount),0) from app.xp_log where user_id=me and day=today and kind not in ('treasure','bonus','adjust')),
    'cap',app.setting('xp_daily_cap',300),'streak',app.streak_of(me),
    'week',(select coalesce(sum(amount),0) from app.xp_log where user_id=me and at>=date_trunc('week',now())),
    'badges',coalesce((select jsonb_agg(code order by at) from app.user_badges where user_id=me),'[]'::jsonb),
    'treasure_open',not exists(select 1 from app.treasure_claims where user_id=me and day=today),
    'boost',extract(epoch from now()) < app.setting('xp_boost_until',0));
end $$;

-- The log can carry the four new moves.
alter table app.mod_actions drop constraint if exists mod_actions_action_check;
alter table app.mod_actions add constraint mod_actions_action_check check (action in
  ('warn','suspend','ban','unban','dismiss','note','content_deleted','content_edited','gift_points','revoke_points','gift_badge','revoke_badge'));

revoke execute on function api.admin_points_state(uuid) from public, anon;
revoke execute on function api.admin_gift_points(uuid,int,text) from public, anon;
revoke execute on function api.admin_revoke_points(uuid,int,text) from public, anon;
revoke execute on function api.admin_gift_badge(uuid,text) from public, anon;
revoke execute on function api.admin_revoke_badge(uuid,text) from public, anon;
grant execute on function api.admin_points_state(uuid) to authenticated;
grant execute on function api.admin_gift_points(uuid,int,text) to authenticated;
grant execute on function api.admin_revoke_points(uuid,int,text) to authenticated;
grant execute on function api.admin_gift_badge(uuid,text) to authenticated;
grant execute on function api.admin_revoke_badge(uuid,text) to authenticated;
