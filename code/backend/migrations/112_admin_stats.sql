-- 112: phase 12 — the numbers the owner panel shows: a daily series, this week against last, the changes worth a
-- look, the peak hours, the level spread, the busiest and the quiet members, and retention by signup week.
create or replace function app.stat_window(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'signups', (select count(*) from app.profiles p where p.created_at::date between p_from and p_to),
    'active', (select count(distinct a.user_id) from app.daily_activity a where a.day between p_from and p_to),
    'lessons', (select coalesce(sum(a.lessons),0) from app.daily_activity a where a.day between p_from and p_to),
    'xp', (select coalesce(sum(x.amount),0) from app.xp_log x where x.day between p_from and p_to and x.kind <> 'bonus'),
    'posts', (select count(*) from app.posts p where p.created_at::date between p_from and p_to));
$$;

create or replace function api.admin_stats(p_days int default 30) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_days int := greatest(1, least(coalesce(p_days,30), 120));
        v_since date; v_w date := app.week_start(); v_now jsonb; v_prev jsonb;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_stats', 30);
  v_since := current_date - (v_days - 1);
  v_now := app.stat_window(v_w, v_w + 6);
  v_prev := app.stat_window(v_w - 7, v_w - 1);
  return jsonb_build_object(
    'days', v_days,
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d.day, 'signups', d.signups, 'active', d.active,
        'lessons', d.lessons, 'xp', d.xp) order by d.day) from (
        select g.day,
          (select count(*) from app.profiles p where p.created_at::date = g.day) signups,
          (select count(distinct a.user_id) from app.daily_activity a where a.day = g.day) active,
          (select coalesce(sum(a.lessons),0) from app.daily_activity a where a.day = g.day) lessons,
          (select coalesce(sum(x.amount),0) from app.xp_log x where x.day = g.day and x.kind <> 'bonus') xp
        from (select generate_series(v_since, current_date, interval '1 day')::date as day) g) d), '[]'::jsonb),
    'week', jsonb_build_object('start', v_w, 'now', v_now, 'prev', v_prev),
    'alerts', coalesce((select jsonb_agg(a order by abs((a->>'pct')::numeric) desc) from (
        select jsonb_build_object('metric', k, 'now', (v_now->>k)::numeric, 'prev', (v_prev->>k)::numeric,
          'pct', round(100 * ((v_now->>k)::numeric - (v_prev->>k)::numeric) / (v_prev->>k)::numeric)) a
        from unnest(array['signups','active','lessons','xp','posts']) k
        where (v_prev->>k)::numeric >= 5
          and abs(100 * ((v_now->>k)::numeric - (v_prev->>k)::numeric) / (v_prev->>k)::numeric) >= 30) q), '[]'::jsonb),
    'hours', coalesce((select jsonb_agg(jsonb_build_object('hour', h, 'n', n) order by h) from (
        select extract(hour from x.at)::int h, count(*) n from app.xp_log x where x.at > v_since::timestamptz group by 1) q), '[]'::jsonb),
    'levels', coalesce((select jsonb_agg(jsonb_build_object('level', lv, 'n', n) order by lv) from (
        select app.level_of(app.xp_total(p.id)) lv, count(*) n from app.profiles p where p.closed_at is null group by 1) q), '[]'::jsonb),
    'top', coalesce((select jsonb_agg(jsonb_build_object('name', app.display_of(t.user_id), 'xp', t.s) order by t.s desc) from (
        select x.user_id, sum(x.amount) s from app.xp_log x where x.at > v_since::timestamptz and x.kind <> 'bonus'
        group by 1 order by 2 desc limit 10) t), '[]'::jsonb),
    'idle', (select count(*) from app.profiles p where p.closed_at is null
        and not exists(select 1 from app.daily_activity a where a.user_id = p.id and a.day >= current_date - 14)),
    'idle_sample', coalesce((select jsonb_agg(app.display_of(p.id)) from (
        select p.id from app.profiles p where p.closed_at is null
          and not exists(select 1 from app.daily_activity a where a.user_id = p.id and a.day >= current_date - 14)
        order by p.created_at limit 5) p), '[]'::jsonb),
    'retention', coalesce((select jsonb_agg(jsonb_build_object('week', c.wk, 'size', c.size, 'w1', c.w1, 'w2', c.w2, 'w3', c.w3) order by c.wk) from (
        select date_trunc('week', p.created_at)::date wk, count(*) size,
          count(*) filter (where exists(select 1 from app.daily_activity a where a.user_id = p.id
            and a.day between date_trunc('week', p.created_at)::date + 7 and date_trunc('week', p.created_at)::date + 13)) w1,
          count(*) filter (where exists(select 1 from app.daily_activity a where a.user_id = p.id
            and a.day between date_trunc('week', p.created_at)::date + 14 and date_trunc('week', p.created_at)::date + 20)) w2,
          count(*) filter (where exists(select 1 from app.daily_activity a where a.user_id = p.id
            and a.day between date_trunc('week', p.created_at)::date + 21 and date_trunc('week', p.created_at)::date + 27)) w3
        from app.profiles p where p.created_at > now() - interval '42 days' group by 1) c), '[]'::jsonb));
end $fn$;
