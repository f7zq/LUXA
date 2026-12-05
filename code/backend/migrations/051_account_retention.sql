-- 051_account_retention.sql — the owner's decision (relayed 4 Dec 12:23 AM): account data is kept 30 days after the
-- account is closed or suspended, then it is erased. Closing no longer deletes on the spot: it schedules the erasure
-- 30 days out, the account stops working at once, and the owner can restore it inside the window or erase it early.
-- The window is a setting (retention_days, 30), so the owner can change it without code.
-- Idempotent.

insert into app.settings(key, value) values ('retention_days', 30) on conflict (key) do nothing;
alter table app.profiles add column if not exists closed_at timestamptz;

create table if not exists app.account_closures(
  user_id uuid primary key,
  requested_at timestamptz not null default now(),
  purge_after timestamptz not null,
  reason text,
  purged_at timestamptz,
  restored_at timestamptz
);

create or replace function app.is_closed(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from app.profiles p where p.id = p_user and p.closed_at is not null)
$$;

create or replace function app.retention_days() returns int language sql stable security definer set search_path='' as $$
  select greatest(coalesce(app.setting('retention_days', 30), 30), 1)
$$;

-- The old call returned nothing; the new one reports the window, so the old signature is dropped first.
drop function if exists api.delete_my_account(text);

-- Closing the account: it stops working immediately, the data stays for the retention window, then it is erased.
create or replace function api.delete_my_account(p_confirm text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_days int;
begin
  if p_confirm is distinct from 'DELETE' then raise exception 'confirmation required'; end if;
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if exists(select 1 from app.roles where user_id = me and is_root) then raise exception 'root owner cannot be deleted' using errcode='42501'; end if;
  v_days := app.retention_days();
  update app.profiles set closed_at = coalesce(closed_at, now()) where id = me;
  insert into app.account_closures(user_id, purge_after, reason) values(me, now() + make_interval(days => v_days), 'closed by the member')
    on conflict(user_id) do update set purge_after = excluded.purge_after, requested_at = now(), restored_at = null;
  delete from auth.sessions where user_id = me;
  insert into app.mod_actions(actor, target_user, action, reason) values(me, me, 'note', 'account closed, data kept ' || v_days || ' days');
  return jsonb_build_object('closed', true, 'purge_after', (select purge_after from app.account_closures where user_id = me), 'days', v_days);
end $$;

-- What the erasure does: the auth row goes, and with it everything that hangs off it. Runs for every closure whose
-- window has passed. Safe to call again: a purged row is marked and skipped.
create or replace function app.purge_due_closures() returns int language plpgsql security definer set search_path='' as $$
declare r record; n int := 0;
begin
  for r in select user_id from app.account_closures where purged_at is null and purge_after <= now() loop
    delete from auth.users where id = r.user_id;
    update app.account_closures set purged_at = now() where user_id = r.user_id;
    insert into app.deletions(done_at) values(now());
    n := n + 1;
  end loop;
  return n;
end $$;

-- The owner's list of closed accounts and their window.
create or replace function api.admin_closures() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_closures', 60);
  return coalesce((
    select jsonb_agg(jsonb_build_object('user', c.user_id, 'username', p.username, 'name', p.display_name,
      'requested_at', c.requested_at, 'purge_after', c.purge_after, 'purged', c.purged_at is not null,
      'days_left', greatest(ceil(extract(epoch from (c.purge_after - now())) / 86400), 0))
      order by c.purged_at nulls last, c.purge_after)
    from app.account_closures c left join app.profiles p on p.id = c.user_id), '[]'::jsonb);
end $$;

-- Restore inside the window: the account works again and nothing is erased.
create or replace function api.admin_restore_account(p_user uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_restore_account', 60);
  if not exists (select 1 from app.account_closures where user_id = p_user and purged_at is null) then
    raise exception 'no open closure' using errcode='22023';
  end if;
  update app.profiles set closed_at = null where id = p_user;
  update app.account_closures set restored_at = now(), purge_after = 'infinity' where user_id = p_user;
  insert into app.mod_actions(actor, target_user, action, reason) values(auth.uid(), p_user, 'note', 'account restored inside the retention window');
  return jsonb_build_object('user', p_user, 'closed', false);
end $$;

-- Erase now, without waiting for the window. Owner only, audited.
create or replace function api.admin_purge_account(p_user uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_purge_account', 30);
  if not exists (select 1 from app.account_closures where user_id = p_user and purged_at is null) then
    raise exception 'no open closure' using errcode='22023';
  end if;
  insert into app.mod_actions(actor, target_user, action, reason) values(auth.uid(), p_user, 'note', 'account erased before the window ended');
  delete from auth.users where id = p_user;
  update app.account_closures set purged_at = now() where user_id = p_user;
  insert into app.deletions(done_at) values(now());
  return jsonb_build_object('user', p_user, 'purged', true);
end $$;

-- The member's own view: closed accounts see this instead of the site, and it says how long the data stays.
create or replace function api.closure_info() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('closed', app.is_closed(me),
    'purge_after', (select purge_after from app.account_closures where user_id = me and purged_at is null),
    'days', app.retention_days());
end $$;

-- The member's own screen reads the closed flag from the same call everything else reads.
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
    'kids_games',coalesce(p.kids_games,true),
    'closed',app.is_closed(auth.uid()));
end $$;

-- The erasure has to happen on its own, not when someone remembers to call it. Where the platform offers pg_cron the
-- sweep runs once a day; where it does not, the function stays callable and the owner's panel reports the backlog.
do $$ begin
  begin
    execute 'create extension if not exists pg_cron';
  exception when others then null;
  end;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('luxa_purge_closed', '15 3 * * *', 'select app.purge_due_closures()');
  end if;
exception when others then null;
end $$;

revoke execute on function api.delete_my_account(text) from public, anon;
revoke execute on function api.closure_info() from public, anon;
revoke execute on function api.admin_closures() from public, anon;
revoke execute on function api.admin_restore_account(uuid) from public, anon;
revoke execute on function api.admin_purge_account(uuid) from public, anon;
grant execute on function api.delete_my_account(text) to authenticated;
grant execute on function api.closure_info() to authenticated;
grant execute on function api.admin_closures() to authenticated;
grant execute on function api.admin_restore_account(uuid) to authenticated;
grant execute on function api.admin_purge_account(uuid) to authenticated;
