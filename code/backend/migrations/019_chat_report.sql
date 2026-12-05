-- Phase 7 addition: report a chat message (public or private). Lands in the same inbox as post reports.
-- The inbox row keeps a copy of the message (text, sender, room, time) so a moderator can judge it even after the
-- private-room purge or a delete. The reported member is not told: no notification, no flag on their side.
alter table app.reports add column if not exists snapshot jsonb;
alter table app.reports drop constraint if exists reports_target_kind_check;
alter table app.reports add constraint reports_target_kind_check check (target_kind in ('user','post','comment','chat'));
create unique index if not exists reports_chat_once_idx on app.reports(reporter, target_id) where target_kind='chat';

create or replace function api.report_chat(p_msg bigint, p_reason text default 'inappropriate', p_note text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.chat_msgs; n int; au record;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if p_reason not in ('abuse','spam','inappropriate','other') then raise exception 'bad reason' using errcode='22023'; end if;
  perform app.rate_limit('report',5);
  select * into v from app.chat_msgs where id=p_msg;
  if not found or not app.room_ok(v.room,false) then raise exception 'not found' using errcode='P0002'; end if;
  if v.author is null then raise exception 'not found' using errcode='P0002'; end if;
  if v.author = me then raise exception 'own message' using errcode='22023'; end if;
  select username, display_name into au from app.profiles where id=v.author;
  insert into app.reports(reporter,target_kind,target_id,target_user,reason,note,snapshot)
    values(me,'chat',p_msg::text,v.author,p_reason,left(p_note,500),
      jsonb_build_object('body',v.body,'room',v.room,'sent_at',v.created_at,'sender',au.username,'sender_name',au.display_name))
    on conflict do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('ok',true,'already',n=0);
end $$;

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
        'status', r.status, 'created_at', r.created_at, 'snapshot', r.snapshot,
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

revoke all on function api.report_chat(bigint,text,text) from public, anon;
grant execute on function api.report_chat(bigint,text,text) to authenticated;
