-- 012_moderation.sql — moderation core (mockup 08): a reports inbox, warnings, suspensions, bans and an action log.
-- Rules live here, in SQL, not in the screen: staff only, staff can never act on the owner or on another staff member,
-- a permanent ban needs two different staff approvals, and every decision is written to the log.
-- A suspended or banned account is refused at the one entry every write call already passes through (app.rate_limit),
-- so a ban reaches every action without touching each function. Idempotent.

create table if not exists app.user_standing(
  user_id uuid primary key references auth.users(id) on delete cascade,
  warnings int not null default 0 check (warnings >= 0),
  suspended_until timestamptz,
  banned_at timestamptz,
  ban_kind text check (ban_kind in ('temp','permanent')),
  updated_at timestamptz not null default now()
);

create table if not exists app.reports(
  id bigserial primary key,
  reporter uuid references auth.users(id) on delete set null,
  target_kind text not null check (target_kind in ('user','post','comment')),
  target_id text not null check (char_length(target_id) between 1 and 64),
  target_user uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('abuse','spam','inappropriate','other')),
  note text check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open','reviewing','closed')),
  created_at timestamptz not null default now(),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  decision text check (decision in ('content_deleted','warned','suspended','banned','dismissed')),
  decision_note text check (char_length(decision_note) <= 500)
);
create index if not exists reports_open_idx on app.reports(status, created_at);

create table if not exists app.mod_actions(
  id bigserial primary key,
  actor uuid references auth.users(id) on delete set null,
  target_user uuid references auth.users(id) on delete set null,
  action text not null check (action in ('warn','suspend','ban','unban','dismiss','note','content_deleted')),
  reason text check (char_length(reason) <= 500),
  days int check (days is null or days between 1 and 3650),
  report_id bigint references app.reports(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists mod_actions_target_idx on app.mod_actions(target_user, created_at desc);

-- The second signature a permanent ban needs. One row per staff member, so the same person cannot sign twice.
create table if not exists app.ban_approvals(
  target_user uuid not null references auth.users(id) on delete cascade,
  actor uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (target_user, actor)
);

-- The single guard: a banned or currently suspended account cannot act. Read calls still work so the screen can explain.
create or replace function app.require_active() returns void language plpgsql stable security definer set search_path='' as $$
declare v app.user_standing; v_uid uuid := auth.uid();
begin
  if v_uid is null then return; end if;
  select * into v from app.user_standing where user_id = v_uid;
  if not found then return; end if;
  if v.banned_at is not null then raise exception 'account banned' using errcode='42501'; end if;
  if v.suspended_until is not null and v.suspended_until > now() then raise exception 'account suspended' using errcode='42501'; end if;
end $$;

-- Every write call already rate-limits through this function, so the standing check rides along with it.
create or replace function app.rate_limit(p_scope text, p_max int) returns void language plpgsql security definer set search_path='' as $$
declare c int;
begin
  perform app.require_active();
  insert into app.login_attempts(key_hash,window_start,n) values(p_scope||':'||md5(auth.uid()::text),date_trunc('minute',now()),1)
    on conflict(key_hash,window_start) do update set n=app.login_attempts.n+1 returning n into c;
  if c>p_max then raise exception 'too many requests' using errcode='54000'; end if;
end $$;

create or replace function app.standing_of(p_user uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v app.user_standing; b boolean;
begin
  select * into v from app.user_standing where user_id = p_user;
  b := coalesce(v.banned_at is not null, false);
  return jsonb_build_object(
    'warnings', coalesce(v.warnings, 0),
    'suspended_until', v.suspended_until,
    'suspended', coalesce(v.suspended_until > now(), false),
    'banned', b,
    'ban_kind', v.ban_kind
  );
end $$;

-- Staff may act on ordinary members only: never on the owner, never on themselves, never on another staff member.
create or replace function app.can_moderate(p_target uuid) returns boolean language plpgsql stable security definer set search_path='' as $$
begin
  if p_target is null then return false; end if;
  if p_target = auth.uid() then return false; end if;
  if exists (select 1 from app.roles r where r.user_id = p_target and r.role = 'owner') then return false; end if;
  if exists (select 1 from app.roles r where r.user_id = p_target and r.role in ('moderator','admin'))
     and not app.is_role('owner') then return false; end if;
  return true;
end $$;

-- My own standing, so the interface can say why an action was refused.
create or replace function api.my_standing() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  return app.standing_of(auth.uid());
end $$;

-- The inbox: open reports first, oldest first, with the reporter's display name and the standing of the reported member.
create or replace function api.admin_reports(p_status text default 'open') returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') and not app.is_role('admin') and not app.is_role('moderator') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_reports', 120);
  if p_status is not null and p_status not in ('open','reviewing','closed','all') then
    raise exception 'bad filter' using errcode='22023';
  end if;
  return jsonb_build_object(
    'counts', jsonb_build_object(
      'open', (select count(*) from app.reports where status='open'),
      'reviewing', (select count(*) from app.reports where status='reviewing'),
      'closed', (select count(*) from app.reports where status='closed')),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'kind', r.target_kind, 'target_id', r.target_id, 'reason', r.reason, 'note', r.note,
        'status', r.status, 'created_at', r.created_at,
        'reporter', coalesce(rp.display_name, '—'),
        'target_user', tu.username,
        'target_standing', case when r.target_user is null then null else app.standing_of(r.target_user) end,
        'decision', r.decision, 'decided_at', r.decided_at, 'decision_note', r.decision_note)
      order by r.created_at)
      from app.reports r
      left join app.profiles rp on rp.id = r.reporter
      left join app.profiles tu on tu.id = r.target_user
      where p_status is null or p_status='all' or r.status = p_status), '[]'::jsonb));
end $$;

-- One decision closes one report and writes the action that goes with it.
create or replace function api.admin_report_decide(p_id bigint, p_action text, p_reason text default null, p_days int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v app.reports; v_target uuid; v_decision text;
begin
  if not app.is_role('owner') and not app.is_role('admin') and not app.is_role('moderator') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_report_decide', 60);
  if p_action not in ('delete','warn','suspend','ban','dismiss') then raise exception 'bad action' using errcode='22023'; end if;
  select * into v from app.reports where id = p_id for update;
  if not found then raise exception 'unknown report' using errcode='22023'; end if;
  if v.status = 'closed' then raise exception 'report already closed' using errcode='22023'; end if;
  v_target := v.target_user;
  if v_target is not null and not app.can_moderate(v_target) then raise exception 'not allowed on this member' using errcode='42501'; end if;
  if p_action = 'suspend' and (p_days is null or p_days < 1 or p_days > 3650) then raise exception 'bad days' using errcode='22023'; end if;
  if p_action = 'ban' then raise exception 'permanent bans go through admin_user_moderate (two approvals)' using errcode='22023'; end if;

  v_decision := case p_action when 'delete' then 'content_deleted' when 'warn' then 'warned'
                             when 'suspend' then 'suspended' else 'dismissed' end;
  update app.reports set status='closed', decided_by=auth.uid(), decided_at=now(), decision=v_decision, decision_note=p_reason
   where id = p_id;
  insert into app.mod_actions(actor,target_user,action,reason,days,report_id)
    values(auth.uid(), v_target, case p_action when 'delete' then 'content_deleted' when 'dismiss' then 'dismiss' else p_action end,
           p_reason, p_days, p_id);
  if p_action = 'warn' and v_target is not null then
    insert into app.user_standing(user_id,warnings) values(v_target,1)
      on conflict(user_id) do update set warnings = app.user_standing.warnings + 1, updated_at = now();
  elsif p_action = 'suspend' and v_target is not null then
    insert into app.user_standing(user_id,suspended_until) values(v_target, now() + make_interval(days => p_days))
      on conflict(user_id) do update set suspended_until = now() + make_interval(days => p_days), updated_at = now();
  end if;
  return jsonb_build_object('id', p_id, 'decision', v_decision, 'target', v_target,
    'standing', case when v_target is null then null else app.standing_of(v_target) end);
end $$;

-- Member search for the panel: username or display name, never the email.
create or replace function api.admin_user_lookup(p_q text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') and not app.is_role('admin') and not app.is_role('moderator') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_user_lookup', 120);
  if p_q is null or char_length(trim(p_q)) < 2 then raise exception 'search too short' using errcode='22023'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'username', p.username, 'display_name', p.display_name,
      'roles', coalesce((select jsonb_agg(r.role) from app.roles r where r.user_id = p.id), '[]'::jsonb),
      'standing', app.standing_of(p.id), 'created_at', p.created_at)
    order by p.created_at desc)
    from app.profiles p
    where p.username ilike '%'||trim(p_q)||'%' or p.display_name ilike '%'||trim(p_q)||'%'
    limit 25), '[]'::jsonb);
end $$;

-- Warn, suspend, unban, or ask for a permanent ban. A permanent ban applies only when a second staff member approves it.
create or replace function api.admin_user_moderate(p_user uuid, p_action text, p_reason text default null, p_days int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare n int;
begin
  if not app.is_role('owner') and not app.is_role('admin') and not app.is_role('moderator') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_user_moderate', 60);
  if p_action not in ('warn','suspend','unban','ban','clear_warnings') then raise exception 'bad action' using errcode='22023'; end if;
  if not app.can_moderate(p_user) then raise exception 'not allowed on this member' using errcode='42501'; end if;
  if p_action = 'suspend' and (p_days is null or p_days < 1 or p_days > 3650) then raise exception 'bad days' using errcode='22023'; end if;

  if p_action = 'warn' then
    insert into app.user_standing(user_id,warnings) values(p_user,1)
      on conflict(user_id) do update set warnings = app.user_standing.warnings + 1, updated_at = now();
    insert into app.mod_actions(actor,target_user,action,reason) values(auth.uid(),p_user,'warn',p_reason);
  elsif p_action = 'clear_warnings' then
    insert into app.user_standing(user_id,warnings) values(p_user,0)
      on conflict(user_id) do update set warnings = 0, updated_at = now();
    insert into app.mod_actions(actor,target_user,action,reason) values(auth.uid(),p_user,'note',p_reason);
  elsif p_action = 'suspend' then
    insert into app.user_standing(user_id,suspended_until) values(p_user, now() + make_interval(days => p_days))
      on conflict(user_id) do update set suspended_until = now() + make_interval(days => p_days), updated_at = now();
    insert into app.mod_actions(actor,target_user,action,reason,days) values(auth.uid(),p_user,'suspend',p_reason,p_days);
  elsif p_action = 'unban' then
    insert into app.user_standing(user_id) values(p_user) on conflict(user_id) do nothing;
    update app.user_standing set banned_at=null, ban_kind=null, suspended_until=null, updated_at=now() where user_id=p_user;
    delete from app.ban_approvals where target_user = p_user;
    insert into app.mod_actions(actor,target_user,action,reason) values(auth.uid(),p_user,'unban',p_reason);
  else -- ban: the two-person rule
    insert into app.ban_approvals(target_user,actor) values(p_user,auth.uid()) on conflict do nothing;
    select count(*) into n from app.ban_approvals where target_user = p_user;
    if n < 2 then
      return jsonb_build_object('state','awaiting_second_approval','approvals',n,'target',p_user,'standing',app.standing_of(p_user));
    end if;
    insert into app.user_standing(user_id,banned_at,ban_kind) values(p_user, now(), 'permanent')
      on conflict(user_id) do update set banned_at = now(), ban_kind = 'permanent', updated_at = now();
    insert into app.mod_actions(actor,target_user,action,reason) values(auth.uid(),p_user,'ban',p_reason);
    return jsonb_build_object('state','banned','approvals',n,'target',p_user,'standing',app.standing_of(p_user));
  end if;
  return jsonb_build_object('state','applied','target',p_user,'standing',app.standing_of(p_user));
end $$;

-- The action log: newest first, for one member or for the whole site.
create or replace function api.admin_action_log(p_user uuid default null, p_limit int default 50) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') and not app.is_role('admin') and not app.is_role('moderator') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_action_log', 120);
  if p_limit is null or p_limit < 1 or p_limit > 200 then raise exception 'bad limit' using errcode='22023'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', a.id, 'action', a.action, 'reason', a.reason, 'days', a.days, 'report_id', a.report_id,
      'at', a.created_at, 'actor', coalesce(ap.display_name,'—'), 'target', tu.username)
    order by a.created_at desc)
    from (select * from app.mod_actions where p_user is null or target_user = p_user order by created_at desc limit p_limit) a
    left join app.profiles ap on ap.id = a.actor
    left join app.profiles tu on tu.id = a.target_user), '[]'::jsonb);
end $$;

-- The banned list, so the panel can show and undo bans.
create or replace function api.admin_banned() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') and not app.is_role('admin') and not app.is_role('moderator') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_banned', 60);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'username', p.username, 'display_name', p.display_name,
      'banned_at', s.banned_at, 'kind', s.ban_kind,
      'approvals', (select count(*) from app.ban_approvals b where b.target_user = p.id))
    order by s.banned_at desc)
    from app.user_standing s join app.profiles p on p.id = s.user_id
    where s.banned_at is not null), '[]'::jsonb);
end $$;

revoke execute on function api.my_standing() from public, anon;
revoke execute on function api.admin_reports(text) from public, anon;
revoke execute on function api.admin_report_decide(bigint,text,text,int) from public, anon;
revoke execute on function api.admin_user_lookup(text) from public, anon;
revoke execute on function api.admin_user_moderate(uuid,text,text,int) from public, anon;
revoke execute on function api.admin_action_log(uuid,int) from public, anon;
revoke execute on function api.admin_banned() from public, anon;
grant execute on function api.my_standing() to authenticated;
grant execute on function api.admin_reports(text) to authenticated;
grant execute on function api.admin_report_decide(bigint,text,text,int) to authenticated;
grant execute on function api.admin_user_lookup(text) to authenticated;
grant execute on function api.admin_user_moderate(uuid,text,text,int) to authenticated;
grant execute on function api.admin_action_log(uuid,int) to authenticated;
grant execute on function api.admin_banned() to authenticated;
