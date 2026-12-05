-- 124: the weekly export. The scheduled job writes the three CSVs the owner asked for (members, xp, activity) once a
-- week and records the run in the same table as the backups, so the panel shows it beside them instead of nowhere.
-- Nothing here runs on a browser request: the record comes from the job, like the nightly one.

-- The run table knew two kinds of backup. The weekly export is a third, and it keeps its own name so the panel can tell
-- a copy of the database from a copy of three tables.
alter table app.backup_runs drop constraint if exists backup_runs_kind_check;
alter table app.backup_runs add constraint backup_runs_kind_check check (kind in ('nightly','manual','export'));

create or replace function app.backup_record(p_kind text, p_status text, p_bytes bigint default null, p_sha256 text default null,
  p_location text default null, p_tables int default null, p_rows bigint default null, p_note text default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare v_id bigint;
begin
  if p_kind not in ('nightly','manual','export') then raise exception 'bad kind' using errcode='22023'; end if;
  if p_status not in ('running','ok','failed') then raise exception 'bad status' using errcode='22023'; end if;
  insert into app.backup_runs(kind,status,bytes,sha256,location,tables,row_count,note,finished_at)
    values(p_kind,p_status,p_bytes,p_sha256,left(p_location,200),p_tables,p_rows,left(p_note,300),
      case when p_status='running' then null else now() end)
    returning id into v_id;
  if p_status <> 'running' then
    update app.backup_requests set handled_at=now() where handled_at is null;
  end if;
  return v_id;
end $$;
revoke all on function app.backup_record(text,text,bigint,text,text,int,bigint,text) from public, anon, authenticated;

-- What the panel tells the owner about the schedule is read from here, so the wording and the job cannot drift apart
-- without someone changing a row.
insert into app.settings_text(key,value) values
  ('export_schedule_ar','كل سبت ٣:٠٠ الفجر بتوقيت القاهرة'),
  ('export_schedule_en','Every Saturday, 3:00 AM Cairo time'),
  ('export_keep_weeks','8')
on conflict (key) do nothing;

-- The same panel call now carries the export: when it last ran, what it wrote, and the schedule it follows.
create or replace function api.admin_backups() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_backups', 60);
  return jsonb_build_object(
    'runs', coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'kind',r.kind,'status',r.status,'at',r.started_at,
        'finished',r.finished_at,'bytes',r.bytes,'sha256',r.sha256,'location',r.location,'tables',r.tables,
        'rows',r.row_count,'note',r.note) order by r.started_at desc)
      from (select * from app.backup_runs order by started_at desc limit 20) r), '[]'::jsonb),
    'pending', (select count(*) from app.backup_requests where handled_at is null),
    'last_ok', (select max(finished_at) from app.backup_runs where status='ok' and kind <> 'export'),
    'export', jsonb_build_object(
      'last', (select max(finished_at) from app.backup_runs where kind='export' and status='ok'),
      'last_at', (select started_at from app.backup_runs where kind='export' order by started_at desc limit 1),
      'last_status', (select status from app.backup_runs where kind='export' order by started_at desc limit 1),
      'last_rows', (select row_count from app.backup_runs where kind='export' order by started_at desc limit 1),
      'last_files', (select tables from app.backup_runs where kind='export' order by started_at desc limit 1),
      'last_bytes', (select bytes from app.backup_runs where kind='export' order by started_at desc limit 1),
      'schedule_ar', (select value from app.settings_text where key='export_schedule_ar'),
      'schedule_en', (select value from app.settings_text where key='export_schedule_en'),
      'keep_weeks', (select value from app.settings_text where key='export_keep_weeks')));
end $$;
revoke all on function api.admin_backups() from public, anon;
grant execute on function api.admin_backups() to authenticated;
