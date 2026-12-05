-- 134: the twelve monitoring checks now run by themselves every hour (they only ran when the owner pressed the button).
-- The checks stay read-only and call no model. Runs older than 30 days are dropped so the list stays short.
select cron.unschedule(jobid) from cron.job where jobname = 'luxa_monitor_hourly';
select cron.schedule('luxa_monitor_hourly', '7 * * * *',
  $$select app.monitor_run(); delete from app.monitor_runs where started_at < now() - interval '30 days'$$);

-- With an hourly run, a condition that stays true must not ring the owner every hour: one alert per same line per day.
create or replace function app.monitor_add(p_run bigint, p_check text, p_sev text, p_line text, p_detail jsonb default '{}'::jsonb) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  insert into app.monitor_findings(run_id,check_name,severity,line_ar,detail) values(p_run,p_check,p_sev,p_line,coalesce(p_detail,'{}'::jsonb));
  if p_sev = 'critical' and not exists (
    select 1 from app.owner_alerts a where a.kind = 'monitor_critical' and a.note = left(p_line,300) and a.created_at > now() - interval '1 day') then
    insert into app.owner_alerts(kind,note) values('monitor_critical',left(p_line,300));
  end if;
end $$;
