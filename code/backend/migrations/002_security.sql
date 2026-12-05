-- LUXA v2, migration 002: sessions, 2FA enforcement, recovery codes, devices, export, delete. Idempotent.
create extension if not exists pgcrypto with schema extensions;

create table if not exists app.recovery_codes(id bigserial primary key, user_id uuid not null references auth.users(id) on delete cascade, code_hash text not null, used_at timestamptz);
create table if not exists app.devices(user_id uuid not null references auth.users(id) on delete cascade, hash text not null check (char_length(hash) between 16 and 128), first_seen timestamptz not null default now(), last_seen timestamptz not null default now(), primary key(user_id,hash));
create table if not exists app.blocked_devices(hash text primary key, blocked_by uuid, blocked_at timestamptz not null default now());
create table if not exists app.deletions(id bigserial primary key, requested_at timestamptz not null default now(), done_at timestamptz);
alter table app.recovery_codes enable row level security;
alter table app.devices enable row level security;
alter table app.blocked_devices enable row level security;
alter table app.deletions enable row level security;

-- staff need a second factor: aal2 in the token. Enforced here, not in the UI.
create or replace function app.require_staff_aal2() returns void language plpgsql stable security definer set search_path='' as $$
begin
  if (app.is_role('moderator') or app.is_role('admin') or app.is_role('owner')) and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then
    raise exception 'second factor required' using errcode='42501';
  end if;
end $$;

-- admin_grant_role now also needs aal2
create or replace function api.admin_grant_role(p_user uuid, p_role text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  if p_role not in ('moderator','admin') then raise exception 'role not grantable'; end if;
  insert into app.roles(user_id,role,granted_by) values(p_user,p_role,auth.uid()) on conflict do nothing;
end $$;

create or replace function api.list_sessions() returns table(id uuid, created_at timestamptz, updated_at timestamptz, user_agent text, current boolean) language plpgsql stable security definer set search_path='' as $$
begin
  return query select s.id, s.created_at, s.updated_at, left(coalesce(s.user_agent,''),120), (s.id::text = coalesce(auth.jwt()->>'session_id','')) from auth.sessions s where s.user_id=auth.uid() order by s.updated_at desc;
end $$;

create or replace function api.revoke_session(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  delete from auth.sessions where id=p_id and user_id=auth.uid();
end $$;

create or replace function api.generate_recovery_codes() returns text[] language plpgsql security definer set search_path='' as $$
declare codes text[]:='{}'; c text; i int;
begin
  perform app.require_staff_aal2();
  delete from app.recovery_codes where user_id=auth.uid();
  for i in 1..10 loop
    c:=lower(encode(extensions.gen_random_bytes(5),'hex'));
    insert into app.recovery_codes(user_id,code_hash) values(auth.uid(), extensions.crypt(c, extensions.gen_salt('bf')));
    codes:=codes||c;
  end loop;
  return codes;
end $$;

create or replace function api.recovery_codes_left() returns int language plpgsql stable security definer set search_path='' as $$
begin
  return (select count(*) from app.recovery_codes where user_id=auth.uid() and used_at is null);
end $$;

-- consume one code. Rate limited per user. A used code never works twice.
create or replace function api.use_recovery_code(p_code text) returns boolean language plpgsql security definer set search_path='' as $$
declare r app.recovery_codes; hit boolean:=false;
begin
  perform app.rate_limit('rc',5);
  for r in select * from app.recovery_codes where user_id=auth.uid() and used_at is null loop
    if r.code_hash = extensions.crypt(lower(coalesce(p_code,'')), r.code_hash) then
      update app.recovery_codes set used_at=now() where id=r.id; hit:=true; exit;
    end if;
  end loop;
  return hit;
end $$;

create or replace function api.register_device(p_hash text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from app.blocked_devices where hash=p_hash) then raise exception 'device blocked' using errcode='42501'; end if;
  insert into app.devices(user_id,hash) values(auth.uid(),p_hash) on conflict(user_id,hash) do update set last_seen=now();
  return jsonb_build_object('accounts_on_device',(select count(distinct user_id) from app.devices where hash=p_hash));
end $$;

create or replace function api.admin_block_device(p_hash text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('admin') or app.is_role('owner')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  insert into app.blocked_devices(hash,blocked_by) values(p_hash,auth.uid()) on conflict do nothing;
end $$;

create or replace function api.export_my_data() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  return jsonb_build_object('profile',(select to_jsonb(p)-'id' from app.profiles p where p.id=auth.uid()),
    'roles',(select coalesce(jsonb_agg(role),'[]') from app.roles where user_id=auth.uid()),
    'devices_seen',(select count(*) from app.devices where user_id=auth.uid()),
    'exported_at',now());
end $$;

-- real delete. The root owner cannot delete the account this way. Needs recent proof of the password via the API layer (aal and fresh login are checked by the proxy); here we require an explicit confirmation word.
create or replace function api.delete_my_account(p_confirm text) returns void language plpgsql security definer set search_path='' as $$
begin
  if p_confirm is distinct from 'DELETE' then raise exception 'confirmation required'; end if;
  if exists(select 1 from app.roles where user_id=auth.uid() and is_root) then raise exception 'root owner cannot be deleted' using errcode='42501'; end if;
  insert into app.deletions(done_at) values(now());
  delete from auth.users where id=auth.uid();
end $$;

revoke all on all tables in schema app from anon, authenticated;
revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant usage on schema api to authenticated;
grant execute on all functions in schema api to authenticated;
