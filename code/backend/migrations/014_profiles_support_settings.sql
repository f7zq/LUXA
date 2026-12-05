-- Slice 9: public profiles, the support page and the site settings panel.
-- Three rules hold here:
--   1. A public profile is a read of numbers that already exist. Nothing new is stored per member, and the only
--      fields a visitor sees are the ones the member's own privacy switch allows.
--   2. The support page shows nothing the owner has not set. Every amount, the period switch and the thanks wall
--      come from settings, and the whole page is closed until support_enabled is '1'. No number is seeded.
--   3. Every setting is server-read. The panel writes through one audited path, owner only, with shape checks,
--      so the bundle can never disagree with what the site does.

-- ---------------------------------------------------------------- streak (one implementation)

-- The streak counts back from today (or yesterday while today is still open), keeps counting over a recorded
-- freeze day, and stops at the first missed day of a week whose freeze is already used. p_consume lets the
-- learning dashboard record that week's freeze; the public profile only reads.
create or replace function app.streak_of(p_user uuid, p_consume boolean) returns int
language plpgsql security definer set search_path='' as $$
declare v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_done int; v_streak int := 0; v_d date; v_first date; v_week date;
begin
  select lessons into v_done from app.daily_activity where user_id=p_user and day=v_today;
  v_done := coalesce(v_done,0);
  select min(day) into v_first from app.daily_activity where user_id=p_user and lessons > 0;
  if v_first is null then return 0; end if;
  v_d := case when v_done > 0 then v_today else v_today - 1 end;
  while v_d >= v_first loop
    if exists(select 1 from app.daily_activity where user_id=p_user and day=v_d and lessons > 0) then
      v_streak := v_streak + 1; v_d := v_d - 1;
    else
      v_week := date_trunc('week', v_d)::date;
      if exists(select 1 from app.streak_freeze_use where user_id=p_user and day=v_d) then
        v_streak := v_streak + 1; v_d := v_d - 1;
      elsif exists(select 1 from app.streak_freeze_use where user_id=p_user and week=v_week) then exit;
      elsif p_consume then
        insert into app.streak_freeze_use(user_id,week,day) values(p_user,v_week,v_d) on conflict do nothing;
        v_streak := v_streak + 1; v_d := v_d - 1;
      else exit;
      end if;
    end if;
  end loop;
  return v_streak;
end $$;

-- the learning dashboard keeps its exact shape; it now reads the one streak implementation
create or replace function api.learn_today() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_today date := (now() at time zone 'Africa/Cairo')::date; v_done int; v_streak int; v_freeze boolean;
begin
  select lessons into v_done from app.daily_activity where user_id=auth.uid() and day=v_today;
  -- the streak runs first: it is what records this week's freeze, so the flag below must be read after it
  v_streak := app.streak_of(auth.uid(), true);
  v_freeze := exists(select 1 from app.streak_freeze_use where user_id=auth.uid() and week=date_trunc('week', v_today)::date);
  return jsonb_build_object('goal', app.setting('daily_goal',3), 'done', coalesce(v_done,0),
    'streak', v_streak, 'freeze_used_this_week', v_freeze);
end $$;

-- ---------------------------------------------------------------- settings the owner controls

-- texts and switches (switches are '0'/'1' in the same table, as the payment and bot panels already do)
insert into app.settings_text(key,value) values
  ('site_title','LUXA'),
  ('site_tagline',''),
  ('founder_bio',''),
  ('support_enabled','0'),
  ('support_message',''),
  ('support_period','once'),
  ('support_thanks','0'),
  ('registration_open','1')
on conflict(key) do nothing;

-- support numbers: 0 means the owner has not set it, and the page shows nothing rather than a guess
insert into app.settings(key,value) values
  ('support_amount_low',0),('support_amount_mid',0),('support_amount_high',0),
  ('support_free_min',0),('support_free_max',0),('ad_free_days',0)
on conflict(key) do nothing;

create table if not exists app.settings_audit(
  id bigserial primary key,
  key text not null,
  old_value text,
  new_value text,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
create index if not exists settings_audit_at_idx on app.settings_audit(changed_at desc);
alter table app.settings_audit enable row level security;

-- ---------------------------------------------------------------- support intents

-- A support intent is a thanks that the owner may confirm. It carries no price the server did not set, and the
-- payment route is deliberately absent until the owner picks one.
create table if not exists app.support_intents(
  id uuid primary key default gen_random_uuid(),
  ref_code text not null unique default ('SP-' || upper(substring(replace(gen_random_uuid()::text,'-',''),1,8))),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount int not null check (amount > 0),
  period text not null check (period in ('once','month')),
  status text not null default 'pending' check (status in ('pending','confirmed','canceled')),
  created_at timestamptz not null default now(),
  confirmed_by uuid,
  confirmed_at timestamptz
);
create index if not exists support_intents_user_idx on app.support_intents(user_id, created_at desc);
alter table app.support_intents enable row level security;

-- the public endpoints need their own limiter: app.rate_limit is keyed to a signed-in member
create table if not exists app.public_hits(
  key text not null,
  at timestamptz not null default now()
);
create index if not exists public_hits_at_idx on app.public_hits(at);
revoke all on app.public_hits from public;

create or replace function app.public_rate(p_key text, p_max int) returns void
language plpgsql security definer set search_path='' as $$
declare k text := md5(coalesce(p_key,''));
begin
  delete from app.public_hits where at < now() - interval '1 hour';
  insert into app.public_hits(key) values (k);
  if (select count(*) from app.public_hits h where h.key = k) > p_max then
    raise exception 'too many requests' using errcode='53400';
  end if;
end $$;

-- the support page, as the server sees it. amounts lists only what the owner actually set.
create or replace function app.support_json() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'enabled', app.setting_text('support_enabled','0') = '1',
    'message', app.setting_text('support_message',''),
    'contact', app.setting_text('support_contact',''),
    'period', app.setting_text('support_period','once'),
    'thanks_wall', app.setting_text('support_thanks','0') = '1',
    'amounts', coalesce((select jsonb_agg(a) from (
        select v as amount from (values (app.setting('support_amount_low',0)),
                                        (app.setting('support_amount_mid',0)),
                                        (app.setting('support_amount_high',0))) t(v)
        where v > 0 order by v) s(a)), '[]'::jsonb),
    'free_min', app.setting('support_free_min',0),
    'free_max', app.setting('support_free_max',0),
    'ad_free_days', app.setting('ad_free_days',0))
$$;

-- ---------------------------------------------------------------- public profile

create or replace function api.public_profile(p_username text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare p app.profiles; v_u uuid; v_role text := 'member'; v_level text; v_official boolean := false;
begin
  if p_username is null or trim(p_username) = '' or char_length(trim(p_username)) > 40 then
    return jsonb_build_object('found', false);
  end if;
  perform app.public_rate('profile:' || lower(trim(p_username)), 120);
  select * into p from app.profiles where lower(username) = lower(trim(p_username)) and coalesce(completed,false);
  if p.id is null then return jsonb_build_object('found', false); end if;
  v_u := p.id;
  if exists(select 1 from app.roles r where r.user_id = v_u and r.role = 'owner') then v_role := 'owner'; v_official := true;
  elsif exists(select 1 from app.roles r where r.user_id = v_u and r.role in ('admin','moderator')) then v_role := 'staff';
  end if;
  v_level := app.my_level(v_u);
  return jsonb_build_object(
    'found', true,
    'username', p.username,
    'display_name', p.display_name,
    'avatar_key', p.avatar_key,
    'level', v_level,
    'role', v_role,
    'official', v_official,
    'bio', case when v_official then app.setting_text('founder_bio','') else '' end,
    'location_hidden', p.hide_location,
    'country', case when p.hide_location then null else p.country end,
    'governorate', case when p.hide_location then null else p.governorate end,
    'counters', jsonb_build_object(
      'streak', app.streak_of(v_u, false),
      'words', (select count(*) from app.word_mastery w where w.user_id = v_u and w.streak >= 3),
      'lessons', coalesce((select sum(d.lessons) from app.daily_activity d where d.user_id = v_u), 0),
      'answers', coalesce((select sum(s.total) from app.skill_points s where s.user_id = v_u), 0),
      'correct', coalesce((select sum(s.correct) from app.skill_points s where s.user_id = v_u), 0),
      'certificates', (select count(*) from jsonb_array_elements(app.cert_all(v_u)->'levels') l
                       where (l->>'eligible')::boolean)));
end $$;

-- ---------------------------------------------------------------- support

create or replace function api.support_config() returns jsonb
language sql stable security definer set search_path='' as $$ select app.support_json() $$;

-- a support intent only exists while the owner has the page open and the amount is one he set
create or replace function api.support_intent(p_amount int, p_period text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_row app.support_intents; v_allowed int[];
begin
  perform app.require_active();
  if app.setting_text('support_enabled','0') <> '1' then raise exception 'support closed' using errcode='42501'; end if;
  perform app.rate_limit('support', 10);
  if p_period is null or p_period not in ('once','month') then raise exception 'bad period' using errcode='22023'; end if;
  if app.setting_text('support_period','once') <> 'both' and p_period <> app.setting_text('support_period','once') then
    raise exception 'bad period' using errcode='22023';
  end if;
  select coalesce(array_agg(v),'{}') into v_allowed from (values (app.setting('support_amount_low',0)),
    (app.setting('support_amount_mid',0)),(app.setting('support_amount_high',0))) t(v) where v > 0;
  if p_amount is null or not (p_amount = any(v_allowed)) then raise exception 'bad amount' using errcode='22023'; end if;
  insert into app.support_intents(user_id, amount, period) values(auth.uid(), p_amount, p_period) returning * into v_row;
  return jsonb_build_object('ref', v_row.ref_code, 'amount', v_row.amount, 'period', v_row.period, 'status', v_row.status);
end $$;

-- ---------------------------------------------------------------- owner settings panel

create or replace function api.admin_site_settings() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  return jsonb_build_object(
    'texts', jsonb_build_object(
      'site_title', app.setting_text('site_title','LUXA'),
      'site_tagline', app.setting_text('site_tagline',''),
      'founder_bio', app.setting_text('founder_bio',''),
      'support_message', app.setting_text('support_message',''),
      'support_contact', app.setting_text('support_contact','')),
    'switches', jsonb_build_object(
      'support_enabled', app.setting_text('support_enabled','0') = '1',
      'support_period', app.setting_text('support_period','once'),
      'support_thanks', app.setting_text('support_thanks','0') = '1',
      'registration_open', app.setting_text('registration_open','1') = '1',
      'bot_enabled', app.setting_text('bot_enabled','0') = '1',
      'pay_enabled', app.setting_text('pay_enabled','0') = '1'),
    'numbers', jsonb_build_object(
      'support_amount_low', app.setting('support_amount_low',0),
      'support_amount_mid', app.setting('support_amount_mid',0),
      'support_amount_high', app.setting('support_amount_high',0),
      'support_free_min', app.setting('support_free_min',0),
      'support_free_max', app.setting('support_free_max',0),
      'ad_free_days', app.setting('ad_free_days',0)),
    'audit', coalesce((select jsonb_agg(a) from (
        select jsonb_build_object('key', s.key, 'old', s.old_value, 'new', s.new_value, 'at', s.changed_at) a
        from app.settings_audit s order by s.changed_at desc limit 30) x), '[]'::jsonb));
end $$;

create or replace function api.admin_set_site_text(p_key text, p_value text) returns void
language plpgsql security definer set search_path='' as $$
declare v_old text; v_new text := coalesce(p_value,'');
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  if p_key not in ('site_title','site_tagline','founder_bio','support_message','support_contact',
                   'support_enabled','support_period','support_thanks','registration_open') then
    raise exception 'bad setting' using errcode='22023';
  end if;
  if p_key = 'support_period' and v_new not in ('once','month','both') then raise exception 'bad period' using errcode='22023'; end if;
  if p_key in ('support_enabled','support_thanks','registration_open') and v_new not in ('0','1') then
    raise exception 'bad switch' using errcode='22023';
  end if;
  if p_key not in ('support_enabled','support_period','support_thanks','registration_open')
     and char_length(v_new) > 500 then raise exception 'too long' using errcode='22023'; end if;
  select value into v_old from app.settings_text where key = p_key;
  insert into app.settings_text(key,value,updated_by,updated_at) values(p_key,v_new,auth.uid(),now())
    on conflict(key) do update set value=excluded.value, updated_by=excluded.updated_by, updated_at=now();
  insert into app.settings_audit(key,old_value,new_value,changed_by) values(p_key,v_old,v_new,auth.uid());
end $$;

create or replace function api.admin_set_site_number(p_key text, p_value int) returns void
language plpgsql security definer set search_path='' as $$
declare v_old int;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  if p_key not in ('support_amount_low','support_amount_mid','support_amount_high','support_free_min','support_free_max','ad_free_days') then
    raise exception 'bad setting' using errcode='22023';
  end if;
  if p_value is null or p_value < 0 or p_value > 100000 then raise exception 'bad number' using errcode='22023'; end if;
  if p_key = 'ad_free_days' and p_value > 3650 then raise exception 'bad number' using errcode='22023'; end if;
  select value into v_old from app.settings where key = p_key;
  insert into app.settings(key,value,updated_by,updated_at) values(p_key,p_value,auth.uid(),now())
    on conflict(key) do update set value=excluded.value, updated_by=excluded.updated_by, updated_at=now();
  insert into app.settings_audit(key,old_value,new_value,changed_by) values(p_key,v_old::text,p_value::text,auth.uid());
end $$;

-- ---------------------------------------------------------------- grants

alter table app.support_intents enable row level security;
revoke all on all tables in schema app from anon, authenticated;
revoke execute on all functions in schema app from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then execute 'grant usage on schema api to anon'; end if;
end $$;

-- public reads: the profile page and the support page's own config. Both are computed, both are limited.
revoke execute on function api.public_profile(text) from public;
revoke execute on function api.support_config() from public;
grant execute on function api.public_profile(text) to anon, authenticated;
grant execute on function api.support_config() to anon, authenticated;

revoke execute on function api.support_intent(int, text) from public, anon;
grant execute on function api.support_intent(int, text) to authenticated;

revoke execute on function api.admin_site_settings() from public, anon;
revoke execute on function api.admin_set_site_text(text, text) from public, anon;
revoke execute on function api.admin_set_site_number(text, int) from public, anon;
grant execute on function api.admin_site_settings() to authenticated;
grant execute on function api.admin_set_site_text(text, text) to authenticated;
grant execute on function api.admin_set_site_number(text, int) to authenticated;

grant execute on all functions in schema api to authenticated;
