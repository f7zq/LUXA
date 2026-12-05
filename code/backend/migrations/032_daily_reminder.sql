-- 032_daily_reminder.sql — phase 9: a study reminder whose hour the member picks himself.
-- The member sets an hour (Cairo time) and can turn it off; the app asks the server on open, and the server sends at most one
-- reminder a day, only after that hour, only when no lesson has been done yet today, and never for a muted kind.
-- This is not the streak warning (029): that one fires on its own at a fixed evening hour only when a streak is about to die.
-- Idempotent.

alter table app.notifications drop constraint if exists notifications_kind_check;
alter table app.notifications add constraint notifications_kind_check check (kind in
  ('comment','reply','mention','follow','report','announce','dm','system','streak','remind'));

create table if not exists app.reminders(
  user_id uuid primary key references auth.users(id) on delete cascade,
  hour int not null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint reminder_hour_range check (hour between 0 and 23)
);
create table if not exists app.reminder_sent(
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);
alter table app.reminders enable row level security;
alter table app.reminder_sent enable row level security;

create or replace function api.my_reminder() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); r app.reminders; v_today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select * into r from app.reminders where user_id = me;
  return jsonb_build_object(
    'hour', coalesce(r.hour, 20),
    'enabled', coalesce(r.enabled, false),
    'set', r.user_id is not null,
    'sent_today', exists (select 1 from app.reminder_sent where user_id = me and day = v_today));
end $$;

create or replace function api.set_reminder(p_hour int, p_on boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('set_reminder', 20);
  if p_hour is null or p_hour < 0 or p_hour > 23 then raise exception 'bad hour' using errcode='22023'; end if;
  insert into app.reminders(user_id, hour, enabled) values(me, p_hour, coalesce(p_on, true))
    on conflict (user_id) do update set hour = excluded.hour, enabled = excluded.enabled, updated_at = now();
  return jsonb_build_object('hour', p_hour, 'enabled', coalesce(p_on, true));
end $$;

create or replace function api.reminder_check() returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  r app.reminders;
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_hour int := extract(hour from (now() at time zone 'Africa/Cairo'));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('reminder_check', 30);
  select * into r from app.reminders where user_id = me;
  if r.user_id is null or not r.enabled then return jsonb_build_object('sent', false, 'reason', 'off'); end if;
  if v_hour < r.hour then return jsonb_build_object('sent', false, 'reason', 'early'); end if;
  if exists (select 1 from app.daily_activity where user_id = me and day = v_today and lessons > 0) then
    return jsonb_build_object('sent', false, 'reason', 'done');
  end if;
  if exists (select 1 from app.reminder_sent where user_id = me and day = v_today) then
    return jsonb_build_object('sent', false, 'reason', 'sent');
  end if;
  insert into app.reminder_sent(user_id, day) values(me, v_today) on conflict do nothing;
  if exists (select 1 from app.notif_prefs where user_id = me and kind = 'remind' and muted) then
    return jsonb_build_object('sent', false, 'reason', 'muted');
  end if;
  insert into app.notifications(user_id, kind, body) values(me, 'remind', left('وقت المذاكرة', 200));
  return jsonb_build_object('sent', true);
end $$;

revoke execute on function api.my_reminder() from public, anon;
revoke execute on function api.set_reminder(int, boolean) from public, anon;
revoke execute on function api.reminder_check() from public, anon;
grant execute on function api.my_reminder() to authenticated;
grant execute on function api.set_reminder(int, boolean) to authenticated;
grant execute on function api.reminder_check() to authenticated;
