-- 133: how many members are online right now, for the panel. A signed-in page sends a light ping every few minutes while it is visible;
-- the server keeps only the last time per member and the panel reads a count of the last five minutes. Nothing else is recorded.

create table if not exists app.presence(
  user_id uuid primary key references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
alter table app.presence enable row level security;

create or replace function api.presence_ping() returns void language plpgsql volatile security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'auth' using errcode='42501'; end if;
  perform app.rate_limit('presence', 40);
  insert into app.presence(user_id, at) values (auth.uid(), now()) on conflict (user_id) do update set at = now();
end $$;

create or replace function api.admin_online() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not app.is_role('owner') and not app.is_role('admin') and not app.is_role('moderator') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_online', 120);
  return jsonb_build_object('now', (select count(*) from app.presence where at > now() - interval '5 minutes'),
                            'hour', (select count(*) from app.presence where at > now() - interval '1 hour'));
end $$;

grant execute on function api.presence_ping() to authenticated;
grant execute on function api.admin_online() to authenticated;
revoke all on function api.presence_ping() from public, anon;
revoke all on function api.admin_online() from public, anon;
-- One row per member, so the table never grows past the member count and needs no purge.
