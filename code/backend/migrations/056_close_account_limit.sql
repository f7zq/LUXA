-- 056: closing an account is a write like any other, and it was the one write without a limiter. Five calls a minute
-- is more than a member needs and far less than a loop. The body is otherwise the 051 version.
create or replace function api.delete_my_account(p_confirm text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_days int;
begin
  if p_confirm is distinct from 'DELETE' then raise exception 'confirmation required'; end if;
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if exists(select 1 from app.roles where user_id = me and is_root) then raise exception 'root owner cannot be deleted' using errcode='42501'; end if;
  perform app.rate_limit('delete_account', 5);
  v_days := app.retention_days();
  update app.profiles set closed_at = coalesce(closed_at, now()) where id = me;
  insert into app.account_closures(user_id, purge_after, reason) values(me, now() + make_interval(days => v_days), 'closed by the member')
    on conflict(user_id) do update set purge_after = excluded.purge_after, requested_at = now(), restored_at = null;
  delete from auth.sessions where user_id = me;
  insert into app.mod_actions(actor, target_user, action, reason) values(me, me, 'note', 'account closed, data kept ' || v_days || ' days');
  return jsonb_build_object('closed', true, 'purge_after', (select purge_after from app.account_closures where user_id = me), 'days', v_days);
end $$;

revoke execute on function api.delete_my_account(text) from public, anon;
grant execute on function api.delete_my_account(text) to authenticated;
