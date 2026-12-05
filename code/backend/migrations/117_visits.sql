-- 117: visitor sources (phase 12). Where visitors come from and which pages they open.
-- What is kept: the day, the route (at most two segments, ids folded), the referring host and a campaign tag.
-- What is never kept: an address, an account, a user agent, a cookie. The only identifier is a hash in the
-- existing rate counter, and it lives there for the same seven days as every other attempt.

create table if not exists app.visits(
  id bigserial primary key,
  day date not null default current_date,
  at timestamptz not null default now(),
  path text not null,
  source text not null,
  medium text not null default 'referral',
  campaign text
);
create index if not exists visits_day_idx on app.visits(day);
create index if not exists visits_source_idx on app.visits(source);
create index if not exists visits_path_idx on app.visits(path);
alter table app.visits enable row level security;
revoke all on app.visits from public;

-- A route, cleaned: two segments at most, a number or a hex id folded to :id, a long slug cut.
create or replace function app.visit_path(p_raw text)
 returns text
 language plpgsql
 immutable
 set search_path to ''
as $function$
declare s text[]; v_out text := ''; i int;
begin
  p_raw := split_part(split_part(coalesce(p_raw, ''), '?', 1), '#', 1);
  s := string_to_array(trim(both '/' from p_raw), '/');
  if coalesce(array_length(s, 1), 0) = 0 then return '/'; end if;
  for i in 1..least(array_length(s, 1), 2) loop
    if s[i] = '' then continue; end if;
    if s[i] ~ '^[0-9a-fA-F]{8,}$' or s[i] ~ '^[0-9]+$' then s[i] := ':id';
    elsif length(s[i]) > 24 then s[i] := left(s[i], 24) || '…';
    end if;
    v_out := v_out || '/' || lower(s[i]);
  end loop;
  v_out := regexp_replace(v_out, '[^a-z0-9/._:…-]', '-', 'g');
  if v_out = '' then v_out := '/'; end if;
  return v_out;
end $function$;

-- A referring host, cleaned: the host alone, without www, and nothing that is not a host.
create or replace function app.visit_source(p_raw text)
 returns text
 language plpgsql
 immutable
 set search_path to ''
as $function$
declare h text;
begin
  if p_raw is null or btrim(p_raw) = '' then return 'direct'; end if;
  -- the two words the page itself can send, before any host is parsed
  if lower(btrim(p_raw)) in ('direct', 'internal') then return lower(btrim(p_raw)); end if;
  h := lower(coalesce(substring(p_raw from '^[a-zA-Z][a-zA-Z0-9+.-]*://([^/:?#]+)'), ''));
  if h = '' then h := lower(split_part(split_part(btrim(p_raw), '/', 1), ':', 1)); end if;
  if h !~ '^[a-z0-9.-]{3,80}$' or h !~ '\.' then return 'other'; end if;
  if h like 'www.%' then h := substr(h, 5); end if;
  return h;
end $function$;

-- One visit, from the page itself. Anyone may call it; the counter is per address per minute and a refusal is
-- silent to the page (counting never breaks a page).
create or replace function api.visit(p_path text, p_source text default null, p_medium text default null, p_campaign text default null)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_ip text; v_n int; v_path text; v_src text; v_med text; v_camp text;
begin
  v_ip := coalesce(nullif(btrim(split_part(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip', ''), ',', 1)), ''), 'local');
  v_n := app.rate_hit('visit', v_ip, 120);
  if v_n > 120 then return; end if;
  v_path := app.visit_path(p_path);
  if v_path is null or length(v_path) > 80 then return; end if;
  v_src := app.visit_source(p_source);
  v_med := lower(coalesce(nullif(btrim(coalesce(p_medium, '')), ''), case when v_src in ('direct', 'internal') then v_src else 'referral' end));
  if v_med !~ '^[a-z0-9_-]{2,20}$' then v_med := 'other'; end if;
  v_camp := lower(nullif(btrim(coalesce(p_campaign, '')), ''));
  if v_camp is not null and v_camp !~ '^[a-z0-9._-]{1,40}$' then v_camp := null; end if;
  insert into app.visits(path, source, medium, campaign) values (v_path, v_src, v_med, v_camp);
end $function$;

revoke all on function api.visit(text, text, text, text) from public;
grant execute on function api.visit(text, text, text, text) to anon, authenticated;

-- The numbers page reads the visitors too.
CREATE OR REPLACE FUNCTION api.admin_stats(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
        from app.profiles p where p.created_at > now() - interval '42 days' group by 1) c), '[]'::jsonb),
    'visits', (select count(*) from app.visits where day >= v_since),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', s.source, 'n', s.n) order by s.n desc) from (
        select v.source, count(*) n from app.visits v where v.day >= v_since group by 1 order by 2 desc limit 8) s), '[]'::jsonb),
    'paths', coalesce((select jsonb_agg(jsonb_build_object('path', q.path, 'n', q.n) order by q.n desc) from (
        select v.path, count(*) n from app.visits v where v.day >= v_since group by 1 order by 2 desc limit 8) q), '[]'::jsonb)
  );
end $function$;

-- Visits outlive the other logs by six months, then the cleanup takes them.
CREATE OR REPLACE FUNCTION app.purge_expired()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_days int := app.retention_days(); v_n jsonb := '{}'::jsonb; v_c int; v_closures int;
begin
  delete from app.mod_archive where restored_at is null and removed_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('mod_archive', v_c);

  delete from app.notifications where read_at is not null and created_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('notifications', v_c);

  delete from app.login_attempts where window_start < now() - interval '7 days';
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('login_attempts', v_c);

  delete from app.chat_typing where at < now() - interval '1 hour';
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('chat_typing', v_c);

  delete from app.cert_verify_hits where at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('cert_verify_hits', v_c);

  delete from app.bot_usage where created_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('bot_usage', v_c);

  delete from app.bot_events where created_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('bot_events', v_c);

  delete from app.public_hits where at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('public_hits', v_c);

  delete from app.email_queue where sent_at is not null and sent_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('email_queue', v_c);

  delete from app.monitor_findings where at < now() - make_interval(days => v_days * 3);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('monitor_findings', v_c);

  delete from app.monitor_runs where started_at < now() - make_interval(days => v_days * 3);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('monitor_runs', v_c);

  delete from app.game_lobbies where status <> 'open' and created_at < now() - interval '1 day';
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('game_lobbies', v_c);

  delete from app.recovery_codes where used_at is not null and used_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('recovery_codes', v_c);

  delete from app.visits where day < current_date - 180;
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('visits', v_c);

  v_closures := app.purge_due_closures();
  return v_n || jsonb_build_object('closed_accounts', v_closures, 'retention_days', v_days, 'at', now());
end $function$
