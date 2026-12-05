-- 091: api.bot_config and api.bot_history write a rate-limit row, so they cannot be declared STABLE: PostgREST runs a
-- STABLE function in a read-only transaction and the insert fails with 25006 (reported to the browser as 405).
create or replace function api.bot_config() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_band text; v_limit int; v_used int; v_on boolean;
begin
  perform app.rate_limit('bot_config', 30);
  v_on := app.setting_text('bot_enabled','0')='1';
  v_band := app.age_band(auth.uid());
  v_limit := app.bot_daily_limit(v_band);
  v_used := app.bot_used(auth.uid());
  return jsonb_build_object('enabled',v_on,'band',v_band,'kids',v_band='u15','limit',v_limit,'used',v_used,
    'left',greatest(v_limit-v_used,0),'modes',jsonb_build_array('lesson','free','roleplay','plan','exam','cv'),
    'notice',case when v_on then '' else 'البوت متوقف مؤقتًا.' end);
end $$;

create or replace function api.bot_history(p_limit int default 30) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  perform app.rate_limit('bot_history', 40);
  if p_limit is null or p_limit < 1 or p_limit > 100 then raise exception 'bad limit' using errcode='22023'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('role',x.role,'body',x.body,'provider',x.provider,'mode',x.mode,'at',x.created_at) order by x.created_at)
    from (select * from app.bot_messages where user_id=auth.uid() order by created_at desc limit p_limit) x), '[]'::jsonb);
end $$;

revoke all on function api.bot_config(), api.bot_history(int) from public, anon;
grant execute on function api.bot_config(), api.bot_history(int) to authenticated;
notify pgrst, 'reload schema';
