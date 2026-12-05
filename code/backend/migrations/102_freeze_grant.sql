-- 102: the streak freeze is paid-only (005) and the owner grants it from his panel. One granted day covers one week;
-- the member reads what he has, and the streak calculation already treats a covered day as a kept day.
create or replace function api.admin_freeze_grant(p_username text, p_day date default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; d date := coalesce(p_day, (now() at time zone 'Africa/Cairo')::date - 1); w date;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_freeze_grant', 30);
  select id into u from app.profiles where lower(username) = lower(btrim(ltrim(coalesce(p_username,''),'@')));
  if u is null then raise exception 'unknown member' using errcode='22023'; end if;
  if d > (now() at time zone 'Africa/Cairo')::date then raise exception 'a freeze covers a day that already passed' using errcode='22023'; end if;
  if d < (now() at time zone 'Africa/Cairo')::date - 60 then raise exception 'too far back' using errcode='22023'; end if;
  w := date_trunc('week', d)::date;
  insert into app.streak_freeze_use(user_id, week, day) values(u, w, d)
    on conflict (user_id, week) do update set day = excluded.day;
  perform app.log_admin('freeze_grant', u::text, d::text);
  return jsonb_build_object('member', app.display_of(u), 'day', d, 'week', w);
end $$;

create or replace function api.admin_freeze_list() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_freeze_list', 60);
  return coalesce((select jsonb_agg(jsonb_build_object('member', app.display_of(f.user_id), 'day', f.day, 'week', f.week) order by f.day desc)
    from (select * from app.streak_freeze_use order by day desc limit 50) f), '[]'::jsonb);
end $$;

create or replace function api.freeze_status() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); today date := (now() at time zone 'Africa/Cairo')::date; f app.streak_freeze_use;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('freeze_status', 60);
  select * into f from app.streak_freeze_use where user_id = me and week = date_trunc('week', today)::date;
  return jsonb_build_object('today', today, 'this_week', f.day, 'covers_today', coalesce(f.day = today, false),
    'used', coalesce(f.day < today, false), 'streak', app.streak_of(me));
end $$;

revoke all on function api.admin_freeze_grant(text,date), api.admin_freeze_list(), api.freeze_status() from public, anon;
grant execute on function api.admin_freeze_grant(text,date), api.admin_freeze_list(), api.freeze_status() to authenticated;
notify pgrst, 'reload schema';
