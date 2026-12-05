-- 092: the owner panel's remaining basics (phase 5). IP bans that actually stop a visitor, backups listed and asked for
-- from the panel, a notification test button, and one full panel change log. Every function here is staff-only with the
-- second factor, and every change it makes writes one row to the log.
create table if not exists app.admin_log(
  id bigserial primary key,
  actor uuid references auth.users(id) on delete set null,
  action text not null check (action ~ '^[a-z_]{3,40}$'),
  target text check (target is null or char_length(target) <= 120),
  detail text check (detail is null or char_length(detail) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists admin_log_at on app.admin_log(created_at desc);
alter table app.admin_log enable row level security;

create or replace function app.log_admin(p_action text, p_target text default null, p_detail text default null) returns void
language sql security definer set search_path='' as $$
  insert into app.admin_log(actor,action,target,detail)
  values(auth.uid(), p_action, left(p_target,120), left(p_detail,500))
$$;

-- settings changes are logged by the tables themselves, so no admin function can change one without leaving a row
create or replace function app.settings_log() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into app.admin_log(actor,action,target,detail)
  values(auth.uid(), 'setting', left(coalesce(new.key, old.key),120),
    left(case when tg_op='INSERT' then 'set '||coalesce(new.value::text,'')
              when tg_op='UPDATE' then coalesce(old.value::text,'')||' -> '||coalesce(new.value::text,'')
              else 'removed' end, 500));
  return coalesce(new, old);
end $$;
drop trigger if exists settings_log_t on app.settings;
create trigger settings_log_t after insert or update or delete on app.settings for each row execute function app.settings_log();
drop trigger if exists settings_text_log_t on app.settings_text;
create trigger settings_text_log_t after insert or update or delete on app.settings_text for each row execute function app.settings_log();

-- ---------- IP bans ----------
-- an entry is one address, or a prefix when it ends with a dot (41.33. = every address that starts with it).
create table if not exists app.ip_bans(
  ip text primary key check (ip ~ '^[0-9a-fA-F:.]{2,45}$'),
  note text check (note is null or char_length(note) <= 200),
  actor uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);
alter table app.ip_bans enable row level security;

create or replace function app.ip_blocked(p_ip text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from app.ip_bans b
     where (b.expires_at is null or b.expires_at > now())
       and (p_ip = b.ip or (right(b.ip,1) = '.' and p_ip like b.ip || '%')))
$$;

-- what the /api proxy calls before a write: it is the only place that sees the visitor's real address.
create or replace function api.ip_ban_hit(p_ip text) returns boolean language plpgsql stable security definer set search_path='' as $$
begin
  if p_ip is null or char_length(p_ip) < 7 then return false; end if;
  return app.ip_blocked(p_ip);
end $$;

create or replace function api.admin_ip_bans() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_ip_bans', 60);
  return coalesce((select jsonb_agg(jsonb_build_object('ip',b.ip,'note',b.note,'at',b.created_at,'expires',b.expires_at,
      'actor',coalesce(p.display_name,'—')) order by b.created_at desc)
    from app.ip_bans b left join app.profiles p on p.id=b.actor), '[]'::jsonb);
end $$;

create or replace function api.admin_ip_ban(p_ip text, p_note text default null, p_days int default null) returns void language plpgsql security definer set search_path='' as $$
declare v text;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_ip_ban', 30);
  v := btrim(coalesce(p_ip,''));
  if v !~ '^[0-9a-fA-F:.]{2,45}$' then raise exception 'bad address' using errcode='22023'; end if;
  if p_days is not null and (p_days < 1 or p_days > 3650) then raise exception 'bad days' using errcode='22023'; end if;
  insert into app.ip_bans(ip,note,actor,expires_at)
    values(v, left(coalesce(p_note,''),200), auth.uid(), case when p_days is null then null else now() + make_interval(days => p_days) end)
    on conflict(ip) do update set note=excluded.note, actor=excluded.actor, created_at=now(), expires_at=excluded.expires_at;
  perform app.log_admin('ip_ban', v, coalesce(p_note,''));
end $$;

create or replace function api.admin_ip_unban(p_ip text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_ip_unban', 30);
  delete from app.ip_bans where ip = btrim(coalesce(p_ip,''));
  if not found then raise exception 'not banned' using errcode='22023'; end if;
  perform app.log_admin('ip_unban', btrim(p_ip), null);
end $$;

-- ---------- backups ----------
create table if not exists app.backup_runs(
  id bigserial primary key,
  kind text not null default 'nightly' check (kind in ('nightly','manual')),
  status text not null default 'running' check (status in ('running','ok','failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  bytes bigint check (bytes is null or bytes >= 0),
  sha256 text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  location text check (location is null or char_length(location) <= 200),
  tables int,
  row_count bigint,
  note text check (note is null or char_length(note) <= 300)
);
alter table app.backup_runs enable row level security;
create table if not exists app.backup_requests(
  id bigserial primary key,
  asked_by uuid references auth.users(id) on delete set null,
  asked_at timestamptz not null default now(),
  handled_at timestamptz
);
alter table app.backup_requests enable row level security;

-- written by the backup job itself (server side, never from a browser).
create or replace function app.backup_record(p_kind text, p_status text, p_bytes bigint default null, p_sha256 text default null,
  p_location text default null, p_tables int default null, p_rows bigint default null, p_note text default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare v_id bigint;
begin
  if p_kind not in ('nightly','manual') then raise exception 'bad kind' using errcode='22023'; end if;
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
    'last_ok', (select max(finished_at) from app.backup_runs where status='ok'));
end $$;

create or replace function api.admin_backup_request() returns bigint language plpgsql security definer set search_path='' as $$
declare v_id bigint;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_backup_request', 10);
  insert into app.backup_requests(asked_by) values(auth.uid()) returning id into v_id;
  perform app.log_admin('backup_request', v_id::text, null);
  return v_id;
end $$;

-- ---------- notification test ----------
create or replace function api.admin_notify_test(p_user uuid default null) returns int language plpgsql volatile security definer set search_path='' as $$
declare v_target uuid; v_n int;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_notify_test', 20);
  v_target := coalesce(p_user, auth.uid());
  if not exists(select 1 from auth.users where id=v_target) then raise exception 'unknown member' using errcode='22023'; end if;
  perform app.notify(v_target, 'system', 'إشعار تجريبي من اللوحة · test notification from the panel');
  select count(*) into v_n from app.notifications where user_id=v_target and read_at is null;
  perform app.log_admin('notify_test', v_target::text, null);
  return v_n;
end $$;

-- ---------- the panel change log ----------
create or replace function api.admin_log(p_limit int default 100) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_log', 60);
  if p_limit is null or p_limit < 1 or p_limit > 300 then raise exception 'bad limit' using errcode='22023'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('kind',x.kind,'action',x.action,'target',x.target,'detail',x.detail,'actor',x.actor,'at',x.at) order by x.at desc)
    from (
      select 'panel'::text as kind, l.action, l.target, l.detail, coalesce(p.display_name,'—') as actor, l.created_at as at
        from app.admin_log l left join app.profiles p on p.id=l.actor
      union all
      select 'moderation', m.action, tu.username, m.reason, coalesce(ap.display_name,'—'), m.created_at
        from app.mod_actions m
        left join app.profiles ap on ap.id=m.actor
        left join app.profiles tu on tu.id=m.target_user
      order by 6 desc
      limit p_limit
    ) x), '[]'::jsonb);
end $$;

-- who is close to the language-warning limit: the alert exists, this is the panel view beside it.
create or replace function api.admin_warn_counts() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_warn_counts', 60);
  return jsonb_build_object('limit', app.setting('chat_warn_limit',1000),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('user',coalesce(p.display_name,p.username,'—'),'n',w.n) order by w.n desc)
      from (select * from app.chat_warnings order by n desc limit 20) w
      left join app.profiles p on p.id=w.user_id), '[]'::jsonb));
end $$;

revoke all on function api.ip_ban_hit(text) from public;
grant execute on function api.ip_ban_hit(text) to anon, authenticated;
revoke all on function app.log_admin(text,text,text), app.settings_log(), app.ip_blocked(text),
  app.backup_record(text,text,bigint,text,text,int,bigint,text) from public, anon, authenticated;
revoke all on function api.admin_ip_bans(), api.admin_ip_ban(text,text,int), api.admin_ip_unban(text),
  api.admin_backups(), api.admin_backup_request(), api.admin_notify_test(uuid), api.admin_log(int),
  api.admin_warn_counts() from public, anon;
grant execute on function api.admin_ip_bans(), api.admin_ip_ban(text,text,int), api.admin_ip_unban(text),
  api.admin_backups(), api.admin_backup_request(), api.admin_notify_test(uuid), api.admin_log(int),
  api.admin_warn_counts() to authenticated;
notify pgrst, 'reload schema';
