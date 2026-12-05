-- 113: phase 12 — the owner's export: the tables he may want out of the site, as CSV text, capped and owner-only.
create or replace function api.admin_export(p_kind text) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare v_csv text; v_rows int := 0; v_cap int := 5000;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_export', 10);
  if p_kind = 'members' then
    select count(*) into v_rows from (select 1 from app.profiles limit v_cap) q;
    select coalesce(string_agg(line, E'\n' order by ord), '') into v_csv from (
      select 0 ord, 'id,username,display_name,created_at,level,xp'::text line
      union all
      select 1 + row_number() over (order by p.created_at), concat_ws(',', p.id, p.username,
        '"' || replace(coalesce(p.display_name,''), '"', '""') || '"', p.created_at,
        app.level_of(app.xp_total(p.id)), app.xp_total(p.id))
      from (select id, username, display_name, created_at from app.profiles order by created_at limit v_cap) p) q;
  elsif p_kind = 'xp' then
    select count(*) into v_rows from (select 1 from app.xp_log limit v_cap) q;
    select coalesce(string_agg(line, E'\n' order by ord), '') into v_csv from (
      select 0 ord, 'day,user_id,kind,amount'::text line
      union all
      select 1 + row_number() over (order by x.at), concat_ws(',', x.day, x.user_id, x.kind, x.amount)
      from (select day, user_id, kind, amount, at from app.xp_log order by at limit v_cap) x) q;
  elsif p_kind = 'activity' then
    select count(*) into v_rows from (select 1 from app.daily_activity limit v_cap) q;
    select coalesce(string_agg(line, E'\n' order by ord), '') into v_csv from (
      select 0 ord, 'day,user_id,lessons'::text line
      union all
      select 1 + row_number() over (order by a.day), concat_ws(',', a.day, a.user_id, a.lessons)
      from (select day, user_id, lessons from app.daily_activity order by day limit v_cap) a) q;
  else
    raise exception 'bad kind' using errcode='22023';
  end if;
  return jsonb_build_object('kind', p_kind, 'rows', v_rows, 'capped', v_rows >= v_cap, 'csv', v_csv);
end $fn$;

revoke execute on function api.admin_stats(int), api.admin_export(text) from public, anon;
grant execute on function api.admin_stats(int), api.admin_export(text) to authenticated;
revoke execute on function app.stat_window(date,date) from public, anon, authenticated;
notify pgrst, 'reload schema';
