-- 142: the owner's robot summary now also counts calls per mode, so he can see which of the robot modes students use.
create or replace function api.admin_bot_usage(p_days int default 14) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_usage', 60);
  if p_days is null or p_days < 1 or p_days > 90 then raise exception 'bad range' using errcode='22023'; end if;
  return jsonb_build_object(
    'days', coalesce((select jsonb_agg(jsonb_build_object('day',d.day,'model_calls',d.calls,'cache_hits',d.cache,'failed',d.failed) order by d.day desc)
      from (select day,
              count(*) filter (where status='consumed') as calls,
              count(*) filter (where status='cached') as cache,
              count(*) filter (where status='failed') as failed
            from app.bot_usage where day >= (now() at time zone 'utc')::date - p_days
            group by day) d),'[]'::jsonb),
    'providers', coalesce((select jsonb_agg(jsonb_build_object('provider',provider,'calls',calls) order by calls desc)
      from (select provider,count(*) as calls from app.bot_usage
             where status='consumed' and day >= (now() at time zone 'utc')::date - p_days group by provider) p),'[]'::jsonb),
    'modes', coalesce((select jsonb_agg(jsonb_build_object('mode',mode,'calls',calls) order by calls desc)
      from (select mode,count(*) as calls from app.bot_usage
             where status in ('consumed','cached') and day >= (now() at time zone 'utc')::date - p_days group by mode) m),'[]'::jsonb),
    'gaps_new', (select count(*) from app.bot_gaps where status='new'),
    'answers_approved', (select count(*) from app.bot_answers),
    'today_calls', (select count(*) from app.bot_usage where day=(now() at time zone 'utc')::date and status='consumed')
  );
end $$;
revoke all on function api.admin_bot_usage(int) from public, anon;
grant execute on function api.admin_bot_usage(int) to authenticated;
