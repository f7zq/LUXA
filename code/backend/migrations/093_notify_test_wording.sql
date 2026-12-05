-- 093: one word, so the notification the test button sends reads the same as the button that sent it.
create or replace function api.admin_notify_test(p_user uuid default null) returns int language plpgsql volatile security definer set search_path='' as $$
declare v_target uuid; v_n int;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_notify_test', 20);
  v_target := coalesce(p_user, auth.uid());
  if not exists(select 1 from auth.users where id=v_target) then raise exception 'unknown member' using errcode='22023'; end if;
  perform app.notify(v_target, 'system', 'إشعار اختبار من اللوحة · test notification from the panel');
  select count(*) into v_n from app.notifications where user_id=v_target and read_at is null;
  perform app.log_admin('notify_test', v_target::text, null);
  return v_n;
end $$;
revoke all on function api.admin_notify_test(uuid) from public, anon;
grant execute on function api.admin_notify_test(uuid) to authenticated;
notify pgrst, 'reload schema';
