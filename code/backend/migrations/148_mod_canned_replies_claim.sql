-- 148: two gaps the third plan pass found in moderation (phase 8): a report could not be claimed by the person working
-- on it, and the team had no canned replies. Both stay in the database, so the panel only offers what these allow.
alter table app.reports add column if not exists assigned_to uuid references auth.users(id) on delete set null;
create index if not exists reports_assigned_idx on app.reports(assigned_to, status);

create table if not exists app.mod_replies(
  id bigserial primary key,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table app.mod_replies enable row level security;

create or replace function api.admin_reports(p_status text default 'open') returns jsonb language plpgsql volatile security definer set search_path='' as $$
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
        'status', r.status, 'created_at', r.created_at, 'snapshot', r.snapshot,
        'reporter', coalesce(rp.display_name, '—'),
        'target_user', tu.username,
        'target_standing', case when r.target_user is null then null else app.standing_of(r.target_user) end,
        'decision', r.decision, 'decided_at', r.decided_at, 'decision_note', r.decision_note,
        'assigned_to', case when r.assigned_to is null then null else (select coalesce(p.display_name, p.username) from app.profiles p where p.id = r.assigned_to) end,
        'assigned_mine', r.assigned_to is not distinct from auth.uid())
      order by r.created_at)
      from app.reports r
      left join app.profiles rp on rp.id = r.reporter
      left join app.profiles tu on tu.id = r.target_user
      where p_status is null or p_status='all' or r.status = p_status), '[]'::jsonb));
end $$;

create or replace function api.admin_report_claim(p_report bigint, p_on boolean default true) returns jsonb
language plpgsql volatile security definer set search_path='' as $fn$
declare v uuid := case when coalesce(p_on,true) then auth.uid() else null end;
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_report_claim', 60);
  update app.reports set assigned_to = v where id = p_report and status <> 'closed';
  if not found then raise exception 'unknown or closed report' using errcode='22023'; end if;
  return jsonb_build_object('id', p_report, 'assigned_to', v);
end $fn$;

create or replace function api.admin_replies() returns jsonb
language plpgsql volatile security definer set search_path='' as $fn$
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_replies', 60);
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body, 'at', r.created_at,
      'by', case when r.created_by is null then null else (select coalesce(p.display_name, p.username) from app.profiles p where p.id = r.created_by) end)
    order by r.id) from app.mod_replies r), '[]'::jsonb);
end $fn$;

create or replace function api.admin_reply_add(p_body text) returns jsonb
language plpgsql volatile security definer set search_path='' as $fn$
declare v text := btrim(coalesce(p_body,'')); v_id bigint;
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_reply_add', 30);
  if char_length(v) not between 1 and 500 then raise exception 'bad reply' using errcode='22023'; end if;
  if (select count(*) from app.mod_replies) >= 50 then raise exception 'too many replies' using errcode='22023'; end if;
  insert into app.mod_replies(body, created_by) values(v, auth.uid()) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $fn$;

create or replace function api.admin_reply_del(p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path='' as $fn$
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_reply_del', 60);
  delete from app.mod_replies where id = p_id;
  return jsonb_build_object('deleted', found);
end $fn$;

revoke all on function api.admin_reports(text), api.admin_report_claim(bigint,boolean), api.admin_replies(),
  api.admin_reply_add(text), api.admin_reply_del(bigint) from public, anon;
grant execute on function api.admin_reports(text), api.admin_report_claim(bigint,boolean), api.admin_replies(),
  api.admin_reply_add(text), api.admin_reply_del(bigint) to authenticated;
notify pgrst, 'reload schema';
