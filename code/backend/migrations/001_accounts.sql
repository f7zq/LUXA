-- LUXA v2, migration 001: accounts. Idempotent. Tables live in app (no browser access); the browser only calls api.* functions.
-- Sign-in guard: api.* is executable by role authenticated only (revoked from anon and public below), and a JWT for that role always carries a user id. So no per-function "is signed in" check exists; tests/t003_anon_denied.mjs proves it for every function.
create schema if not exists app;
create schema if not exists api;
revoke all on schema app from public;

create table if not exists app.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique check (username ~ '^[a-z][a-z0-9_]{2,19}$'),
  display_name text check (char_length(display_name) between 1 and 40),
  avatar_key text check (avatar_key ~ '^[a-z0-9-]{1,40}$'),
  birth_year int check (birth_year between 1900 and 2100),
  country text check (char_length(country)=2),
  governorate text check (char_length(governorate)<=40),
  hide_location boolean not null default false,
  kids_mode boolean not null default false,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists app.roles(
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','moderator','admin','owner')),
  is_root boolean not null default false,
  granted_by uuid, granted_at timestamptz not null default now(),
  primary key(user_id, role)
);
create unique index if not exists one_root_owner on app.roles(is_root) where is_root;
create table if not exists app.login_attempts(key_hash text not null, window_start timestamptz not null, n int not null default 0, primary key(key_hash, window_start));
alter table app.profiles enable row level security;
alter table app.roles enable row level security;
alter table app.login_attempts enable row level security;

-- Shared rate limit: every limited api function calls app.rate_limit(scope, max per minute).
create or replace function app.rate_limit(p_scope text, p_max int) returns void language plpgsql security definer set search_path='' as $$
declare c int;
begin
  insert into app.login_attempts(key_hash,window_start,n) values(p_scope||':'||md5(auth.uid()::text),date_trunc('minute',now()),1)
    on conflict(key_hash,window_start) do update set n=app.login_attempts.n+1 returning n into c;
  if c>p_max then raise exception 'too many requests' using errcode='54000'; end if;
end $$;

create or replace function app.protect_root() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='DELETE' and old.is_root then raise exception 'root owner is protected'; end if;
  if tg_op='UPDATE' and old.is_root and (new.is_root is distinct from old.is_root or new.role is distinct from old.role or new.user_id is distinct from old.user_id) then raise exception 'root owner is protected'; end if;
  return coalesce(new, old);
end $$;
drop trigger if exists protect_root on app.roles;
create trigger protect_root before update or delete on app.roles for each row execute function app.protect_root();

create or replace function app.is_role(r text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from app.roles where user_id=auth.uid() and role=r) $$;

create or replace function api.me() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p app.profiles; rl text[];
begin
  select * into p from app.profiles where id=auth.uid();
  select coalesce(array_agg(role),'{}') into rl from app.roles where user_id=auth.uid();
  return jsonb_build_object('id',auth.uid(),'username',p.username,'display_name',p.display_name,'avatar_key',p.avatar_key,'country',p.country,'governorate',p.governorate,'hide_location',p.hide_location,'kids_mode',p.kids_mode,'completed',coalesce(p.completed,false),'roles',rl);
end $$;

create or replace function api.username_available(u text) returns boolean language plpgsql security definer set search_path='' as $$
begin
  u:=lower(coalesce(u,''));
  if u !~ '^[a-z][a-z0-9_]{2,19}$' then return false; end if;
  perform app.rate_limit('u',30);
  return not exists(select 1 from app.profiles where username=u);
end $$;

create or replace function api.complete_profile(p_username text, p_display text, p_birth_year int, p_country text, p_gov text, p_hide boolean, p_avatar text) returns jsonb language plpgsql security definer set search_path='' as $$
declare age int; u text;
begin
  u:=lower(coalesce(p_username,''));
  if u !~ '^[a-z][a-z0-9_]{2,19}$' then raise exception 'bad username'; end if;
  if p_birth_year is null or p_birth_year > extract(year from now())::int or p_birth_year < 1900 then raise exception 'bad birth year'; end if;
  age:=extract(year from now())::int - p_birth_year;
  insert into app.profiles(id,username,display_name,avatar_key,birth_year,country,governorate,hide_location,kids_mode,completed)
  values(auth.uid(),u,p_display,p_avatar,p_birth_year,upper(p_country),p_gov,coalesce(p_hide,false),age<15,true)
  on conflict(id) do update set username=excluded.username,display_name=excluded.display_name,avatar_key=excluded.avatar_key,birth_year=excluded.birth_year,country=excluded.country,governorate=excluded.governorate,hide_location=excluded.hide_location,kids_mode=excluded.kids_mode,completed=true;
  insert into app.roles(user_id,role) values(auth.uid(),'user') on conflict do nothing;
  return api.me();
exception when unique_violation then raise exception 'username taken' using errcode='23505';
end $$;

-- api.admin_grant_role lives only in 002_security.sql (its final form requires staff aal2); zero-duplication law: one definition, one file.
-- grants: browser roles can run api.* only
revoke all on all tables in schema app from anon, authenticated;
revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant usage on schema api to authenticated;
grant execute on all functions in schema api to authenticated;
