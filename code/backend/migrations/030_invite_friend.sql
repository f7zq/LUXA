-- 030_invite_friend.sql — phase 9: a member invites a friend with a link, and earns points only after the friend really studies.
-- The abuse rules, in order: one claim per new member for life, no inviting yourself, the points wait until the invited member
-- finishes his first lesson (recorded by the server, never by the browser), at most a few rewards a day per inviter, and the
-- reward counts toward the same daily XP cap as lessons. Idempotent.

alter table app.xp_log drop constraint if exists xp_log_kind_check;
alter table app.xp_log add constraint xp_log_kind_check check (kind in ('lesson','unit','mastered','treasure','bonus','adjust','invite'));

insert into app.settings(key,value) values ('invite_xp',50),('invite_reward_daily',3) on conflict(key) do nothing;

create table if not exists app.invites(
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists app.invite_claims(
  invitee uuid primary key references auth.users(id) on delete cascade,
  inviter uuid not null references auth.users(id) on delete cascade,
  code text not null,
  claimed_at timestamptz not null default now(),
  rewarded_at timestamptz,
  constraint invite_not_self check (invitee <> inviter)
);
create index if not exists invite_claims_inviter_idx on app.invite_claims(inviter, rewarded_at);
alter table app.invites enable row level security;
alter table app.invite_claims enable row level security;

-- the code is minted here, once per member, and never sent from the browser
create or replace function app.invite_code(p_user uuid) returns text language plpgsql security definer set search_path='' as $$
declare v text;
begin
  select code into v from app.invites where user_id = p_user;
  if v is not null then return v; end if;
  for i in 1..5 loop
    v := upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
    begin
      insert into app.invites(user_id, code) values(p_user, v) on conflict (user_id) do nothing;
      select code into v from app.invites where user_id = p_user;
      return v;
    exception when unique_violation then v := null;
    end;
  end loop;
  raise exception 'could not mint a code' using errcode='55000';
end $$;

-- the friend's points wait for a real lesson: this runs from the daily activity table, never from a page
create or replace function app.invite_reward(p_invitee uuid) returns int language plpgsql security definer set search_path='' as $$
declare c app.invite_claims; per_day int := app.setting('invite_reward_daily',3); today date := (now() at time zone 'Africa/Cairo')::date; got int; amt int;
begin
  select * into c from app.invite_claims where invitee = p_invitee and rewarded_at is null;
  if c.invitee is null then return 0; end if;
  select count(*) into got from app.invite_claims
    where inviter = c.inviter and rewarded_at is not null and (rewarded_at at time zone 'Africa/Cairo')::date = today;
  if got >= per_day then return 0; end if;
  amt := app.award_xp(c.inviter,'invite',app.setting('invite_xp',50));
  if amt <= 0 then return 0; end if;
  update app.invite_claims set rewarded_at = now() where invitee = p_invitee;
  return amt;
end $$;

create or replace function app.invite_on_activity() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if NEW.lessons > 0 then perform app.invite_reward(NEW.user_id); end if;
  return NEW;
end $$;
drop trigger if exists invite_activity on app.daily_activity;
create trigger invite_activity after insert or update on app.daily_activity for each row execute function app.invite_on_activity();

-- ---------------------------------------------------------------- the two calls the pages use

create or replace function api.my_invite() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  v := app.invite_code(me);
  return jsonb_build_object(
    'code', v,
    'path', '/register?ref=' || v,
    'xp', app.setting('invite_xp',50),
    'invited', (select count(*) from app.invite_claims where inviter = me),
    'rewarded', (select count(*) from app.invite_claims where inviter = me and rewarded_at is not null));
end $$;

create or replace function api.invite_claim(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v text := upper(btrim(coalesce(p_code,''))); inv uuid;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('invite_claim', 5);
  if v !~ '^[0-9A-F]{8}$' then raise exception 'bad code' using errcode='22023'; end if;
  select user_id into inv from app.invites where code = v;
  if inv is null then raise exception 'bad code' using errcode='22023'; end if;
  if inv = me then raise exception 'own code' using errcode='22023'; end if;
  if exists (select 1 from app.invite_claims where invitee = me) then
    return jsonb_build_object('ok', false, 'reason', 'already');
  end if;
  insert into app.invite_claims(invitee, inviter, code) values(me, inv, v) on conflict (invitee) do nothing;
  return jsonb_build_object('ok', true, 'reason', 'claimed');
end $$;

revoke execute on function api.my_invite() from public, anon;
revoke execute on function api.invite_claim(text) from public, anon;
grant execute on function api.my_invite() to authenticated;
grant execute on function api.invite_claim(text) to authenticated;
