-- Two small repairs from the full review (2026-12-04).
-- 1) api.register_device runs on every page load and is idempotent per (user, device), so 20 a minute turned an
--    ordinary browse into "too many requests", which PostgREST reports as a 500. The guard stays, the ceiling moves
--    to a number no real visitor reaches.
-- 2) The payment search could not find a username typed with a trailing @ (the user typed luxa_owner@). The @ is
--    stripped before matching, so a pasted address finds the same account as the bare username.
create or replace function api.register_device(p_hash text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_hash text := lower(btrim(coalesce(p_hash,'')));
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('register_device', 120);
  if v_hash !~ '^[a-z0-9_-]{16,128}$' then raise exception 'bad device hash' using errcode='22023'; end if;
  if exists(select 1 from app.blocked_devices where hash=v_hash) then raise exception 'device blocked' using errcode='42501'; end if;
  insert into app.devices(user_id,hash) values(auth.uid(),v_hash) on conflict(user_id,hash) do update set last_seen=now();
  return jsonb_build_object('accounts_on_device',(select count(distinct user_id) from app.devices where hash=v_hash));
end $$;

create or replace function api.admin_find_user(p_q text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_q text := regexp_replace(btrim(coalesce(p_q,'')), '@+$', '');
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_find_user', 120);
  if char_length(v_q) < 2 then raise exception 'search too short' using errcode='22023'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'username', p.username, 'name', p.display_name, 'kids', p.kids_mode,
      'plan', s.plan_code, 'expires_at', s.expires_at, 'expired', s.expires_at <= now())
      order by p.username)
    from app.profiles p
    left join app.subscriptions s on s.user_id = p.id
    left join auth.users u on u.id = p.id
    where p.completed
      and (p.username ilike '%'||v_q||'%' or p.display_name ilike '%'||v_q||'%' or u.email ilike '%'||v_q||'%')
    limit 10), '[]'::jsonb);
end $$;
