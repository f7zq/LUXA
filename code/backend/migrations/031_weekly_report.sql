-- 031_weekly_report.sql — phase 9: the weekly progress report, built on the server and queued for the mailer.
-- Nothing here sends anything: the queue is filled by staff, and a separate sender reads it, sends through the mail provider and
-- marks the row. One report per member per week (a unique key), only for members who actually studied that week, never for
-- kids-mode accounts, and never for a member who muted the weekly mail. Idempotent.

create table if not exists app.email_queue(
  id bigserial primary key,
  user_id uuid references auth.users(id) on delete set null,
  to_email text not null,
  subject text not null,
  body text not null,
  week_start date not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  error text,
  unique (user_id, week_start)
);
create index if not exists email_queue_pending_idx on app.email_queue(id) where sent_at is null;
alter table app.email_queue enable row level security;

insert into app.settings(key,value) values ('weekly_report_on',1) on conflict(key) do nothing;

-- the week runs Monday to Sunday, in Cairo time, like every other day boundary on the site
create or replace function app.week_start(p_day date) returns date language sql immutable as $$
  select p_day - (extract(isodow from p_day)::int - 1)
$$;

create or replace function app.week_stats(p_user uuid, p_week date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_from date := app.week_start(p_week); v_to date := app.week_start(p_week) + 6; v_lessons int; v_xp int; v_days int; v_lvl int; v_lvl_to int;
begin
  select coalesce(sum(a.lessons),0)::int, count(*) filter (where a.lessons > 0)::int into v_lessons, v_days
    from app.daily_activity a where a.user_id = p_user and a.day between v_from and v_to;
  select coalesce(sum(x.amount),0)::int into v_xp from app.xp_log x where x.user_id = p_user and x.day between v_from and v_to;
  v_lvl := app.level_of(app.xp_total(p_user));
  v_lvl_to := (v_lvl * v_lvl * 50)::int;
  return jsonb_build_object('from', v_from, 'to', v_to, 'lessons', v_lessons, 'xp', v_xp, 'days', v_days,
    'streak', app.streak_of(p_user), 'level', v_lvl, 'to_next', greatest(v_lvl_to - app.xp_total(p_user), 0));
end $$;

-- the report as the member reads it: plain text, real numbers, nothing invented
create or replace function app.weekly_text(p_user uuid, p_week date) returns text language plpgsql stable security definer set search_path='' as $$
declare s jsonb; nm text;
begin
  s := app.week_stats(p_user, p_week);
  select coalesce(nullif(display_name,''), username, 'صاحبي') into nm from app.profiles where id = p_user;
  return 'أهلاً ' || nm || '،' || chr(10) || chr(10) ||
    'ده ملخص أسبوعك في LUXA من ' || to_char((s->>'from')::date,'DD/MM') || ' إلى ' || to_char((s->>'to')::date,'DD/MM') || ':' || chr(10) ||
    '- دروس خلصتها: ' || (s->>'lessons') || chr(10) ||
    '- نقط كسبتها: ' || (s->>'xp') || chr(10) ||
    '- أيام نشطة: ' || (s->>'days') || chr(10) ||
    '- سلسلتك الحالية: ' || (s->>'streak') || ' يوم' || chr(10) ||
    '- مستواك: ' || (s->>'level') || ' (فاضل ' || (s->>'to_next') || ' نقطة للمستوى اللي بعده)' || chr(10) || chr(10) ||
    'كمّل بنفس الإيقاع، درس واحد في اليوم بيفرق.' || chr(10) || chr(10) || 'LUXA';
end $$;

-- staff fill the queue; the sender does the sending
create or replace function app.enqueue_weekly(p_week date default null) returns int language plpgsql security definer set search_path='' as $$
declare v_from date := app.week_start(coalesce(p_week, (now() at time zone 'Africa/Cairo')::date)); v_to date; n int := 0; r record;
begin
  if app.setting('weekly_report_on',1) <> 1 then return 0; end if;
  v_to := v_from + 6;
  for r in
    select p.id, u.email
      from app.profiles p join auth.users u on u.id = p.id
      where p.completed and not p.kids_mode and u.email is not null
        and exists (select 1 from app.daily_activity a where a.user_id = p.id and a.day between v_from and v_to and a.lessons > 0)
        and not exists (select 1 from app.notif_prefs n where n.user_id = p.id and n.kind = 'weekly' and n.muted)
  loop
    insert into app.email_queue(user_id, to_email, subject, body, week_start)
      values (r.id, r.email, 'ملخص أسبوعك في LUXA', app.weekly_text(r.id, v_from), v_from)
      on conflict (user_id, week_start) do nothing;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- the calls

create or replace function api.weekly_preview() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return app.week_stats(me, (now() at time zone 'Africa/Cairo')::date) || jsonb_build_object('text', app.weekly_text(me, (now() at time zone 'Africa/Cairo')::date));
end $$;

create or replace function api.admin_queue_weekly(p_week date default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare n int;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  n := app.enqueue_weekly(p_week);
  return jsonb_build_object('queued', n, 'pending', (select count(*) from app.email_queue where sent_at is null));
end $$;

create or replace function api.email_queue_pending(p_limit int default 50) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  return jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'to', q.to_email, 'subject', q.subject, 'body', q.body, 'week', q.week_start) order by q.id)
    from (select * from app.email_queue where sent_at is null order by id limit least(greatest(coalesce(p_limit,50),1),200)) q), '[]'::jsonb));
end $$;

create or replace function api.email_queue_done(p_id bigint, p_error text default null) returns void language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  if p_error is null then
    update app.email_queue set sent_at = now(), error = null where id = p_id and sent_at is null;
  else
    update app.email_queue set error = left(p_error, 300) where id = p_id and sent_at is null;
  end if;
end $$;

revoke execute on function api.weekly_preview() from public, anon;
revoke execute on function api.admin_queue_weekly(date) from public, anon;
revoke execute on function api.email_queue_pending(int) from public, anon;
revoke execute on function api.email_queue_done(bigint, text) from public, anon;
grant execute on function api.weekly_preview() to authenticated;
grant execute on function api.admin_queue_weekly(date) to authenticated;
grant execute on function api.email_queue_pending(int) to authenticated;
grant execute on function api.email_queue_done(bigint, text) to authenticated;
