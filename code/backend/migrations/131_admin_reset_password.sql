-- 131: an admin (owner or admin, not a moderator) resets a member's password from the panel.
-- The server makes a one-time temporary password, sets it, ends every session of that member and logs the act without the password.
-- The panel shows the password once. It is never stored in clear anywhere.

create or replace function api.admin_reset_password(p_user uuid) returns text language plpgsql volatile security definer set search_path='' as $$
declare v_pw text;
begin
  if not app.is_role('owner') and not app.is_role('admin') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_reset_password', 10);
  if not app.can_moderate(p_user) then raise exception 'not allowed on this member' using errcode='42501'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'no member' using errcode='22023'; end if;
  v_pw := 'Lx' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4)) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '9';
  update auth.users set encrypted_password = extensions.crypt(v_pw, extensions.gen_salt('bf')), updated_at = now() where id = p_user;
  delete from auth.sessions where user_id = p_user;
  insert into app.mod_actions(actor, target_user, action, reason) values (auth.uid(), p_user, 'note', 'password reset by staff');
  return v_pw;
end $$;
grant execute on function api.admin_reset_password(uuid) to authenticated;
revoke all on function api.admin_reset_password(uuid) from public, anon;
