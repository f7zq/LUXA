-- 067: the twelve monitoring bots (phase 12E). Scheduled, rule-based, read-only, free: no model is called anywhere in
-- this file, and no check reads a private message. One run walks the twelve checks in order and writes what crossed a
-- line to app.monitor_findings; the run itself is written to app.monitor_runs even when nothing was found, so a bot
-- that stopped running shows up as silence instead of as health. Every threshold is a row in app.settings, so the
-- owner can move any of them without a migration.
--
-- Two of the twelve read something other than what the plan note first named, and say so here rather than pretend:
--   * check 1 (auth_failures): the auth provider keeps its own failure log and does not expose it, so the site cannot
--     read failed sign-ins. The check reads the limiter instead (app.login_attempts): an account or the site as a
--     whole hammering the API is the signal that is actually here.
--   * check 12 (content_moderation): there is no staff log table in this schema. The check reads what does exist: the
--     reports decided today with a removal decision, and members whose warning count reached the limit.

create table if not exists app.monitor_runs (
  id bigserial primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  findings int not null default 0,
  failed text,
  error text
);
alter table app.monitor_runs enable row level security;
revoke all on app.monitor_runs from public;

create table if not exists app.monitor_findings (
  id bigserial primary key,
  run_id bigint not null references app.monitor_runs(id) on delete cascade,
  check_name text not null,
  severity text not null check (severity in ('critical','warn','info')),
  line_ar text not null,
  detail jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
create index if not exists monitor_findings_at_idx on app.monitor_findings(at desc);
create index if not exists monitor_findings_check_idx on app.monitor_findings(check_name, at desc);
alter table app.monitor_findings enable row level security;
revoke all on app.monitor_findings from public;

-- the thresholds, as defaults the owner can change from the panel
insert into app.settings(key,value) values
  ('mon_auth_account_max',20),('mon_auth_site_max',200),('mon_report_age_h',24),('mon_report_open_max',10),
  ('mon_kids_pending_h',12),('mon_pay_wait_h',24),('mon_xp_over_pct',10),('mon_bonus_day_max',5),
  ('mon_bot_fail_pct',30),('mon_bot_gap_day_max',80),('mon_rate_hour_max',50),('mon_mod_deletes_day',10),
  ('mon_warn_max',3),('mon_table_mb',100),('mon_db_mb',400),('mon_verify_hour_max',30)
on conflict (key) do nothing;

create or replace function app.monitor_add(p_run bigint, p_check text, p_sev text, p_line text, p_detail jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
  insert into app.monitor_findings(run_id,check_name,severity,line_ar,detail) values(p_run,p_check,p_sev,p_line,coalesce(p_detail,'{}'::jsonb));
  if p_sev = 'critical' then
    insert into app.owner_alerts(kind,note) values('monitor_critical',left(p_line,300));
  end if;
end $$;
revoke execute on function app.monitor_add(bigint,text,text,text,jsonb) from public;

create or replace function app.monitor_run() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_run bigint; v_failed text[] := '{}'; v_count int := 0; v_c int; v_s bigint; v_pct numeric; v_mb numeric; v_t text;
begin
  insert into app.monitor_runs default values returning id into v_run;

  -- 1: an account, or the site, hammering the API in the last hour (see the note at the top of this file)
  begin
    select count(*) into v_c from (
      select split_part(key_hash,':',2) k from app.login_attempts
      where window_start > now() - interval '1 hour'
      group by 1 having sum(n) > app.setting('mon_auth_account_max',20)) q;
    if v_c > 0 then
      perform app.monitor_add(v_run,'auth_failures','critical','حساب واحد عدّى حد المحاولات في الساعة: '||v_c,
        jsonb_build_object('accounts',v_c,'limit',app.setting('mon_auth_account_max',20)));
    end if;
    select coalesce(sum(n),0) into v_s from app.login_attempts where window_start > now() - interval '1 hour';
    if v_s > app.setting('mon_auth_site_max',200) then
      perform app.monitor_add(v_run,'auth_failures','critical','الموقع كله عدّى حد المحاولات في الساعة: '||v_s,
        jsonb_build_object('attempts',v_s,'limit',app.setting('mon_auth_site_max',200)));
    end if;
  exception when others then v_failed := v_failed || 'auth_failures'; end;

  -- 2: a banned or suspended member still writing
  begin
    select count(*) into v_c from (
      select 1 from app.user_standing s where (s.banned_at is not null or s.suspended_until > now())
        and (exists(select 1 from app.xp_log x where x.user_id=s.user_id and x.at > now() - interval '1 hour')
          or exists(select 1 from app.posts p where p.author=s.user_id and p.created_at > now() - interval '1 hour')
          or exists(select 1 from app.comments c where c.author=s.user_id and c.created_at > now() - interval '1 hour')
          or exists(select 1 from app.chat_msgs m where m.author=s.user_id and m.room not like 'dm:%' and m.created_at > now() - interval '1 hour'))) q;
    if v_c > 0 then
      perform app.monitor_add(v_run,'standing_leak','critical','عضو موقوف أو محظور بيكتب: '||v_c, jsonb_build_object('members',v_c));
    end if;
  exception when others then v_failed := v_failed || 'standing_leak'; end;

  -- 3: reports left open
  begin
    select count(*) into v_c from app.reports where status = 'open';
    if v_c > app.setting('mon_report_open_max',10) then
      perform app.monitor_add(v_run,'report_backlog','critical','بلاغات مفتوحة أكتر من الحد: '||v_c, jsonb_build_object('open',v_c,'limit',app.setting('mon_report_open_max',10)));
    end if;
    select count(*) into v_c from app.reports where status = 'open' and created_at < now() - make_interval(hours => app.setting('mon_report_age_h',24));
    if v_c > 0 then
      perform app.monitor_add(v_run,'report_backlog','critical','بلاغ مفتوح أكتر من '||app.setting('mon_report_age_h',24)||' ساعة: '||v_c, jsonb_build_object('stale',v_c));
    end if;
  exception when others then v_failed := v_failed || 'report_backlog'; end;

  -- 4: a kids signup alert nobody handled
  begin
    select count(*) into v_c from app.owner_alerts
      where kind = 'kids_signup' and handled_at is null and created_at < now() - make_interval(hours => app.setting('mon_kids_pending_h',12));
    if v_c > 0 then
      perform app.monitor_add(v_run,'kids_pending','warn','تنبيه تسجيل طفل مستني من غير معالجة: '||v_c, jsonb_build_object('pending',v_c));
    end if;
  exception when others then v_failed := v_failed || 'kids_pending'; end;

  -- 5: a transfer waiting for the owner's word
  begin
    select count(*) into v_c from app.payment_orders
      where status = 'pending' and created_at < now() - make_interval(hours => app.setting('mon_pay_wait_h',24));
    if v_c > 0 then
      perform app.monitor_add(v_run,'payment_waiting','warn','تحويل مستني تأكيد أكتر من '||app.setting('mon_pay_wait_h',24)||' ساعة: '||v_c, jsonb_build_object('waiting',v_c));
    end if;
  exception when others then v_failed := v_failed || 'payment_waiting'; end;

  -- 6: XP past the daily cap, or too many bonus rows in one day
  begin
    select count(*) into v_c from (
      select user_id, day, sum(amount) total from app.xp_log where kind <> 'bonus' group by 1,2
      having sum(amount) > (300 * (100 + app.setting('mon_xp_over_pct',10)) / 100)) q;
    if v_c > 0 then
      perform app.monitor_add(v_run,'xp_anomaly','critical','عضو عدّى سقف النقط اليومي: '||v_c, jsonb_build_object('members',v_c));
    end if;
    select count(*) into v_c from (
      select user_id, day from app.xp_log where kind = 'bonus' group by 1,2 having count(*) > app.setting('mon_bonus_day_max',5)) q;
    if v_c > 0 then
      perform app.monitor_add(v_run,'xp_anomaly','critical','صفوف مكافأة أكتر من الحد في يوم: '||v_c, jsonb_build_object('members',v_c));
    end if;
  exception when others then v_failed := v_failed || 'xp_anomaly'; end;

  -- 7: a streak that does not match the days behind it
  begin
    select count(*) into v_c from app.streak_alerts a
      where a.streak > 0 and not exists(select 1 from app.daily_activity d where d.user_id=a.user_id and d.day=a.day and d.lessons > 0);
    if v_c > 0 then
      perform app.monitor_add(v_run,'streak_inconsistency','warn','سلسلة مسجّلة من غير دروس في نفس اليوم: '||v_c, jsonb_build_object('rows',v_c));
    end if;
    select count(*) into v_c from app.streak_freeze_use f
      where exists(select 1 from app.daily_activity d where d.user_id=f.user_id and d.day=f.day and d.lessons > 0);
    if v_c > 0 then
      perform app.monitor_add(v_run,'streak_inconsistency','warn','تجميد استُخدم في يوم فيه دروس أصلاً: '||v_c, jsonb_build_object('rows',v_c));
    end if;
  exception when others then v_failed := v_failed || 'streak_inconsistency'; end;

  -- 8: the robot failing too often, or its gap queue filling up
  begin
    select coalesce(round(100.0 * count(*) filter (where status = 'failed') / nullif(count(*),0)),0) into v_pct
      from app.bot_usage where created_at > now() - interval '1 hour';
    if v_pct > app.setting('mon_bot_fail_pct',30) then
      perform app.monitor_add(v_run,'bot_health','warn','نسبة فشل البوت في الساعة: '||v_pct||'%', jsonb_build_object('fail_pct',v_pct));
    end if;
    select count(*) into v_c from app.bot_gaps where status = 'new' and asked_at > now() - interval '1 day';
    if v_c > app.setting('mon_bot_gap_day_max',80) then
      perform app.monitor_add(v_run,'bot_health','warn','أسئلة جديدة في قايمة الفراغات: '||v_c, jsonb_build_object('gaps',v_c));
    end if;
  exception when others then v_failed := v_failed || 'bot_health'; end;

  -- 9: one scope pressing the limiter hard (by scope only, never by member)
  begin
    select count(*) into v_c from (
      select split_part(key_hash,':',1) scope from app.login_attempts
      where window_start > now() - interval '1 hour' group by 1 having sum(n) > app.setting('mon_rate_hour_max',50)) q;
    if v_c > 0 then
      perform app.monitor_add(v_run,'rate_pressure','info','نطاقات عدّت حد الضغط في الساعة: '||v_c, jsonb_build_object('scopes',v_c));
    end if;
  exception when others then v_failed := v_failed || 'rate_pressure'; end;

  -- 10: data growth, per table and for the database
  begin
    for v_t in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='app' and c.relkind='r' and pg_total_relation_size(c.oid) > app.setting('mon_table_mb',100)::bigint * 1024 * 1024 loop
      perform app.monitor_add(v_run,'data_growth','warn','جدول عدّى حده: '||v_t, jsonb_build_object('table',v_t));
    end loop;
    select pg_database_size(current_database()) / 1024.0 / 1024.0 into v_mb;
    if v_mb > app.setting('mon_db_mb',400) then
      perform app.monitor_add(v_run,'data_growth','warn','حجم الداتابيز: '||round(v_mb)||' ميجا', jsonb_build_object('mb',round(v_mb)));
    end if;
  exception when others then v_failed := v_failed || 'data_growth'; end;

  -- 11: one certificate-verify counter at its cap (the lockout found in PASS 87)
  begin
    select count(*) into v_c from (
      select key from app.cert_verify_hits where at > now() - interval '1 hour' group by 1 having count(*) >= app.setting('mon_verify_hour_max',30)) q;
    if v_c > 0 then
      perform app.monitor_add(v_run,'verify_pressure','info','عدّاد تحقق شهادة وصل للسقف: '||v_c, jsonb_build_object('keys',v_c));
    end if;
  exception when others then v_failed := v_failed || 'verify_pressure'; end;

  -- 12: moderation volume, and a member collecting warnings (see the note at the top of this file)
  begin
    select count(*) into v_c from app.reports
      where decided_at > now() - interval '1 day' and decision = 'content_deleted';
    if v_c > app.setting('mon_mod_deletes_day',10) then
      perform app.monitor_add(v_run,'content_moderation','warn','محتوى اتشال في يوم: '||v_c, jsonb_build_object('removed',v_c));
    end if;
    select count(*) into v_c from app.user_standing where warnings >= app.setting('mon_warn_max',3);
    if v_c > 0 then
      perform app.monitor_add(v_run,'content_moderation','warn','أعضاء وصلوا حد التحذيرات: '||v_c, jsonb_build_object('members',v_c));
    end if;
  exception when others then v_failed := v_failed || 'content_moderation'; end;

  select count(*) into v_count from app.monitor_findings where run_id = v_run;
  update app.monitor_runs set finished_at = now(), findings = v_count,
    failed = nullif(array_to_string(v_failed,' '),'') where id = v_run;
  return jsonb_build_object('run', v_run, 'findings', v_count, 'failed', to_jsonb(v_failed));
end $$;
revoke execute on function app.monitor_run() from public;

-- the panel calls this; nothing else can
create or replace function api.admin_monitor_run() returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_monitor_run', 6);
  return app.monitor_run();
end $$;
revoke execute on function api.admin_monitor_run() from public, anon;
grant execute on function api.admin_monitor_run() to authenticated;

-- the daily report is the last day of findings, the weekly the last seven plus the run history
create or replace function api.admin_monitor_report(p_days int default 1) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_days int := greatest(1, least(coalesce(p_days,1), 30));
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_monitor_report', 30);
  return jsonb_build_object(
    'days', v_days,
    'findings', coalesce((select jsonb_agg(jsonb_build_object('check',check_name,'severity',severity,'line',line_ar,'detail',detail,'at',at)
      order by at desc) from app.monitor_findings where at > now() - make_interval(days => v_days)), '[]'::jsonb),
    'runs', coalesce((select jsonb_agg(jsonb_build_object('id',id,'started',started_at,'finished',finished_at,'findings',findings,'failed',failed)
      order by started_at desc) from (select * from app.monitor_runs where started_at > now() - make_interval(days => v_days) order by started_at desc limit 50) r), '[]'::jsonb),
    'last_run', (select max(started_at) from app.monitor_runs),
    'critical', (select count(*) from app.monitor_findings where severity='critical' and at > now() - make_interval(days => v_days)),
    'warn', (select count(*) from app.monitor_findings where severity='warn' and at > now() - make_interval(days => v_days)),
    'info', (select count(*) from app.monitor_findings where severity='info' and at > now() - make_interval(days => v_days)));
end $$;
revoke execute on function api.admin_monitor_report(int) from public, anon;
grant execute on function api.admin_monitor_report(int) to authenticated;
