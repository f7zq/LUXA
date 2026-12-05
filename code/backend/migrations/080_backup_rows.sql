-- 080: the nightly backup builds its own dump inside the database, in one call.
-- The caller (the nightly job) only has to take the jsonb, gzip it and put it somewhere outside the database.
-- Counters and session machinery are left out: they are rebuilt on their own and would bloat every file.
create or replace function app.backup_rows()
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare v jsonb := '{}'::jsonb; r record; part jsonb;
begin
  for r in select t.table_schema s, t.table_name n from information_schema.tables t
           where (t.table_schema='app' or (t.table_schema='auth' and t.table_name='users'))
             and t.table_type='BASE TABLE'
             and t.table_name not in ('login_attempts','cert_verify_hits')
           order by 1,2 loop
    execute format('select coalesce(jsonb_agg(x),''[]''::jsonb) from %I.%I x', r.s, r.n) into part;
    v := v || jsonb_build_object(r.s||'.'||r.n, part);
  end loop;
  return jsonb_build_object('taken_at', now(), 'tables', v);
end $fn$;

revoke all on function app.backup_rows() from public, anon, authenticated;
