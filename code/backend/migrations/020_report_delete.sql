-- Phase 7 addition: "delete content" on a report really deletes the post, comment or chat message.
-- What was removed is kept on the report (snapshot). Post reports also keep a copy from the moment of reporting.
create or replace function api.admin_report_decide(p_id bigint, p_action text, p_reason text default null, p_days int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v app.reports; v_target uuid; v_decision text; v_snap jsonb;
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
  -- "Delete content" really removes it. A copy of what was removed stays on the report (and on any other open report for it).
  if p_action = 'delete' and v.target_kind in ('post','comment','chat') then
    if v.target_kind = 'post' then
      select jsonb_build_object('body',p.body,'sent_at',p.created_at,'sender',pr.username,'sender_name',pr.display_name) into v_snap
        from app.posts p left join app.profiles pr on pr.id=p.author where p.id = v.target_id::bigint;
      delete from app.posts where id = v.target_id::bigint;
    elsif v.target_kind = 'comment' then
      select jsonb_build_object('body',c.body,'sent_at',c.created_at,'sender',pr.username,'sender_name',pr.display_name) into v_snap
        from app.comments c left join app.profiles pr on pr.id=c.author where c.id = v.target_id::bigint;
      delete from app.comments where id = v.target_id::bigint;
    else
      select jsonb_build_object('body',m.body,'room',m.room,'sent_at',m.created_at,'sender',pr.username,'sender_name',pr.display_name) into v_snap
        from app.chat_msgs m left join app.profiles pr on pr.id=m.author where m.id = v.target_id::bigint;
      delete from app.chat_msgs where id = v.target_id::bigint;
    end if;
    update app.reports set snapshot = coalesce(snapshot, v_snap) where id = p_id;
    update app.reports set status='closed', decided_by=auth.uid(), decided_at=now(), decision='content_deleted',
           decision_note=coalesce(decision_note,'content already removed'), snapshot = coalesce(snapshot, v_snap)
     where target_kind = v.target_kind and target_id = v.target_id and status <> 'closed' and id <> p_id;
  end if;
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

create or replace function api.report_post(p_post bigint, p_reason text, p_note text default null) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; au record;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('report',5);
  select * into v from app.posts where id=p_post and deleted_at is null;
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  select username, display_name into au from app.profiles where id=v.author;
  insert into app.reports(reporter,target_kind,target_id,target_user,reason,note,snapshot)
    values(me,'post',p_post::text,v.author,p_reason,left(p_note,500),
      jsonb_build_object('body',v.body,'sent_at',v.created_at,'sender',au.username,'sender_name',au.display_name));
end $$;
