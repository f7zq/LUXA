-- 064: register_device took any string, from anyone, as often as they liked. A member could fill the devices table with
-- invented hashes (and a cross-site request could do it for them), the shape was only checked by the table after the
-- insert, and an anonymous call reached the insert before failing on the not-null. It now refuses an empty session, a
-- hash outside the shape the fingerprint actually has, and a burst, in that order.
create or replace function api.register_device(p_hash text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_hash text := lower(btrim(coalesce(p_hash,'')));
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('register_device', 20);
  if v_hash !~ '^[a-z0-9_-]{16,128}$' then raise exception 'bad device hash' using errcode='22023'; end if;
  if exists(select 1 from app.blocked_devices where hash=v_hash) then raise exception 'device blocked' using errcode='42501'; end if;
  insert into app.devices(user_id,hash) values(auth.uid(),v_hash) on conflict(user_id,hash) do update set last_seen=now();
  return jsonb_build_object('accounts_on_device',(select count(distinct user_id) from app.devices where hash=v_hash));
end $$;

revoke execute on function api.register_device(text) from public, anon;
grant execute on function api.register_device(text) to authenticated;
