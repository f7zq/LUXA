-- 099: supervision batch one. Removed content is archived and can be put back, a punishment can be appealed to a
-- different reviewer, the reporter hears the outcome, trust points decide two real perks, and a whole page of reports
-- can be decided at once. Every rule stays here; the panel only offers what these functions allow.
create table if not exists app.mod_archive(
  id bigserial primary key,
  kind text not null check (kind in ('post','comment','chat')),
  target_id bigint not null,
  author uuid references auth.users(id) on delete set null,
  report_id bigint references app.reports(id) on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  meta jsonb not null default '{}'::jsonb,
  removed_by uuid references auth.users(id) on delete set null,
  removed_at timestamptz not null default now(),
  restored_at timestamptz,
  restored_by uuid references auth.users(id) on delete set null
);
create index if not exists mod_archive_open_idx on app.mod_archive(restored_at, removed_at desc);

create table if not exists app.trust(
  user_id uuid primary key references auth.users(id) on delete cascade,
  points int not null default 0 check (points >= 0),
  updated_at timestamptz not null default now()
);
alter table app.reports add column if not exists priority boolean not null default false;

create table if not exists app.appeals(
  id bigserial primary key,
  action_id bigint not null unique references app.mod_actions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 10 and 800),
  status text not null default 'open' check (status in ('open','upheld','overturned','reduced')),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists appeals_open_idx on app.appeals(status, created_at);

alter table app.mod_archive enable row level security;
alter table app.trust enable row level security;
alter table app.appeals enable row level security;

create or replace function app.trust_points(p_user uuid) returns int language sql stable security definer set search_path='' as $$
  select coalesce((select points from app.trust where user_id = p_user), 0);
$$;

create or replace function app.trust_add(p_user uuid, p_delta int) returns int language plpgsql security definer set search_path='' as $$
declare v int;
begin
  if p_user is null or p_delta is null or p_delta = 0 then return app.trust_points(p_user); end if;
  insert into app.trust(user_id,points) values(p_user, greatest(p_delta,0))
    on conflict(user_id) do update set points = greatest(app.trust.points + p_delta, 0), updated_at = now()
    returning points into v;
  return v;
end $$;

create or replace function app.trust_level(p_points int) returns text language sql immutable as $$
  select case when p_points >= 40 then 'guardian' when p_points >= 20 then 'trusted' when p_points >= 5 then 'member' else 'new' end;
$$;

create or replace function api.trust_of() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); v int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('trust_of', 30);
  v := app.trust_points(me);
  return jsonb_build_object('points', v, 'level', app.trust_level(v),
    'next', case when v >= 40 then null when v >= 20 then 40 when v >= 5 then 20 else 5 end,
    'perks', case when v >= 40 then jsonb_build_array('priority_report','club_create')
                  when v >= 20 then jsonb_build_array('priority_report') else '[]'::jsonb end);
end $$;

create or replace function app.report_priority() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.reporter is not null and app.trust_points(new.reporter) >= 20 then new.priority := true; end if;
  return new;
end $$;
drop trigger if exists report_priority_t on app.reports;
create trigger report_priority_t before insert on app.reports for each row execute function app.report_priority();

create or replace function api.club_create(p_slug text, p_name text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('club_create', 5);
  if app.trust_points(me) < 40 then raise exception 'needs guardian trust' using errcode='42501'; end if;
  if p_slug !~ '^[a-z0-9-]{3,30}$' or char_length(coalesce(p_name,'')) not between 2 and 40 then raise exception 'bad club' using errcode='22023'; end if;
  insert into app.clubs(slug,name_ar,name_en,created_by) values(p_slug,p_name,p_name,me) on conflict (slug) do nothing;
  insert into app.club_members(club_id,user_id) select id, me from app.clubs where slug=p_slug on conflict do nothing;
end $$;

create or replace function app.archive_removed(p_kind text, p_id bigint, p_report bigint default null) returns void
language plpgsql security definer set search_path='' as $$
declare v_body text; v_author uuid; v_meta jsonb;
begin
  if exists (select 1 from app.mod_archive where kind=p_kind and target_id=p_id and restored_at is null) then return; end if;
  if p_kind = 'post' then
    select body, author, jsonb_build_object('created_at', created_at, 'pinned', pinned) into v_body, v_author, v_meta
      from app.posts where id = p_id;
  elsif p_kind = 'comment' then
    select body, author, jsonb_build_object('created_at', created_at, 'post_id', post_id, 'parent_id', parent_id) into v_body, v_author, v_meta
      from app.comments where id = p_id;
  elsif p_kind = 'chat' then
    select body, author, jsonb_build_object('created_at', created_at, 'room', room, 'reply_to', reply_to) into v_body, v_author, v_meta
      from app.chat_msgs where id = p_id;
  else
    return;
  end if;
  if v_body is null then return; end if;
  insert into app.mod_archive(kind,target_id,author,report_id,body,meta,removed_by)
    values(p_kind, p_id, v_author, p_report, left(v_body,2000), coalesce(v_meta,'{}'::jsonb), auth.uid());
end $$;

create or replace function api.admin_archive(p_limit int default 50) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_archive', 60);
  return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'kind',a.kind,'target_id',a.target_id,'body',a.body,
      'meta',a.meta,'at',a.removed_at,'restored_at',a.restored_at,'report_id',a.report_id,
      'author',case when a.author is null then null else app.display_of(a.author) end) order by a.removed_at desc)
    from (select * from app.mod_archive order by removed_at desc limit least(greatest(coalesce(p_limit,50),1),200)) a), '[]'::jsonb);
end $$;

create or replace function api.admin_archive_restore(p_id bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare v app.mod_archive; v_new bigint; v_created timestamptz;
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_archive_restore', 20);
  select * into v from app.mod_archive where id = p_id for update;
  if not found then raise exception 'unknown archive row' using errcode='22023'; end if;
  if v.restored_at is not null then raise exception 'already restored' using errcode='22023'; end if;
  v_created := coalesce((v.meta->>'created_at')::timestamptz, now());
  if v.kind = 'post' then
    insert into app.posts(id,author,body,created_at,pinned) values(v.target_id,v.author,v.body,v_created,coalesce((v.meta->>'pinned')::boolean,false))
      on conflict (id) do nothing returning id into v_new;
    if v_new is null then insert into app.posts(author,body,created_at) values(v.author,v.body,v_created) returning id into v_new; end if;
  elsif v.kind = 'comment' then
    if not exists (select 1 from app.posts where id = (v.meta->>'post_id')::bigint) then
      raise exception 'the post under this comment is gone' using errcode='22023';
    end if;
    insert into app.comments(id,post_id,parent_id,author,body,created_at)
      values(v.target_id,(v.meta->>'post_id')::bigint,nullif(v.meta->>'parent_id','')::bigint,v.author,v.body,v_created)
      on conflict (id) do nothing returning id into v_new;
    if v_new is null then
      insert into app.comments(post_id,parent_id,author,body,created_at)
        values((v.meta->>'post_id')::bigint,nullif(v.meta->>'parent_id','')::bigint,v.author,v.body,v_created) returning id into v_new;
    end if;
  else
    insert into app.chat_msgs(id,room,author,body,reply_to,created_at)
      values(v.target_id,coalesce(v.meta->>'room','public'),v.author,v.body,nullif(v.meta->>'reply_to','')::bigint,v_created)
      on conflict (id) do nothing returning id into v_new;
    if v_new is null then
      insert into app.chat_msgs(room,author,body,reply_to,created_at)
        values(coalesce(v.meta->>'room','public'),v.author,v.body,nullif(v.meta->>'reply_to','')::bigint,v_created) returning id into v_new;
    end if;
  end if;
  update app.mod_archive set restored_at = now(), restored_by = auth.uid() where id = p_id;
  perform app.log_admin('archive_restore', v.kind || ' ' || v.target_id, 'new id ' || v_new);
  return jsonb_build_object('kind', v.kind, 'id', v_new, 'original', v.target_id);
end $$;

create or replace function api.appeal_file(p_action bigint, p_body text) returns bigint language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.mod_actions; t text; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('appeal_file', 5);
  t := btrim(coalesce(p_body,''));
  if char_length(t) not between 10 and 800 then raise exception 'bad appeal' using errcode='22023'; end if;
  select * into v from app.mod_actions where id = p_action;
  if not found or v.target_user is distinct from me then raise exception 'unknown action' using errcode='22023'; end if;
  if v.action not in ('warn','suspend','ban','content_deleted') then raise exception 'this action cannot be appealed' using errcode='22023'; end if;
  if v.created_at < now() - interval '14 days' then raise exception 'the appeal window has passed' using errcode='22023'; end if;
  insert into app.appeals(action_id,user_id,body) values(p_action,me,t) returning id into v_id;
  return v_id;
exception when unique_violation then raise exception 'already appealed' using errcode='22023';
end $$;

create or replace function api.appeals_mine() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('appeals_mine', 20);
  return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'action_id',a.action_id,'status',a.status,'at',a.created_at,
      'decided_at',a.decided_at,'note',a.note,'what',m.action) order by a.created_at desc)
    from app.appeals a join app.mod_actions m on m.id = a.action_id where a.user_id = me), '[]'::jsonb);
end $$;

create or replace function api.admin_appeals() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_appeals', 60);
  return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'body',a.body,'status',a.status,'at',a.created_at,
      'member',app.display_of(a.user_id),'what',m.action,'days',m.days,'reason',m.reason,'action_at',m.created_at,
      'actor',case when m.actor is null then null else app.display_of(m.actor) end,'mine',m.actor = auth.uid()) order by a.created_at)
    from app.appeals a join app.mod_actions m on m.id = a.action_id where a.status = 'open'), '[]'::jsonb);
end $$;

create or replace function api.admin_appeal_decide(p_id bigint, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path='' as $$
declare a app.appeals; m app.mod_actions;
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_appeal_decide', 30);
  if p_decision not in ('upheld','overturned','reduced') then raise exception 'bad decision' using errcode='22023'; end if;
  select * into a from app.appeals where id = p_id for update;
  if not found then raise exception 'unknown appeal' using errcode='22023'; end if;
  if a.status <> 'open' then raise exception 'appeal already decided' using errcode='22023'; end if;
  select * into m from app.mod_actions where id = a.action_id;
  if m.actor = auth.uid() then raise exception 'a different reviewer answers this appeal' using errcode='42501'; end if;
  if p_decision = 'overturned' then
    update app.user_standing set banned_at = null, ban_kind = null, suspended_until = null,
      warnings = greatest(warnings - 1, 0), updated_at = now() where user_id = a.user_id;
    perform app.trust_add(a.user_id, 2);
    perform app.notify(a.user_id, 'system', 'التظلم اتقبل والإجراء اتشال. آسفين على اللبس.', 'appeal:' || p_id);
  elsif p_decision = 'reduced' then
    update app.user_standing set suspended_until = null, updated_at = now() where user_id = a.user_id;
    perform app.notify(a.user_id, 'system', 'التظلم اتقبل جزئيًا والوقف اتشال.', 'appeal:' || p_id);
  else
    perform app.trust_add(a.user_id, -5);
    perform app.notify(a.user_id, 'system', 'التظلم اتراجع والإجراء فضل زي ما هو.', 'appeal:' || p_id);
  end if;
  update app.appeals set status = p_decision, decided_by = auth.uid(), decided_at = now(), note = left(coalesce(p_note,''),500) where id = p_id;
  perform app.log_admin('appeal_' || p_decision, a.user_id::text, left(coalesce(p_note,''),80));
end $$;

create or replace function api.admin_report_decide(p_id bigint, p_action text, p_reason text default null, p_days int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v app.reports; v_target uuid; v_decision text; v_snap jsonb; v_msg text;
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
  if p_action = 'delete' and v.target_kind in ('post','comment','chat') then
    perform app.archive_removed(v.target_kind, v.target_id::bigint, p_id);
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
  v_msg := case v_decision when 'content_deleted' then 'بلاغك اتراجع والمحتوى اتشال. شكرًا لمساعدتك.'
                            when 'warned' then 'بلاغك اتراجع والعضو أخد تحذير.'
                            when 'suspended' then 'بلاغك اتراجع والعضو اتوقف مؤقتًا.'
                            else 'بلاغك اتراجع ومحصلش إجراء.' end;
  if v.reporter is not null then perform app.notify(v.reporter, 'system', v_msg, 'report:' || p_id); end if;
  if v.reporter is not null and v_decision <> 'dismissed' then perform app.trust_add(v.reporter, 3); end if;
  if v_target is not null and v_decision <> 'dismissed' then perform app.trust_add(v_target, -3); end if;
  return jsonb_build_object('id', p_id, 'decision', v_decision, 'target', v_target,
    'standing', case when v_target is null then null else app.standing_of(v_target) end);
end $$;

create or replace function api.admin_reports_bulk(p_ids bigint[], p_action text, p_reason text default null, p_days int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i bigint; done jsonb := '[]'::jsonb; failed jsonb := '[]'::jsonb;
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_reports_bulk', 10);
  if p_ids is null or array_length(p_ids,1) is null or array_length(p_ids,1) > 50 then raise exception 'send 1 to 50 reports' using errcode='22023'; end if;
  foreach i in array p_ids loop
    begin
      perform api.admin_report_decide(i, p_action, p_reason, p_days);
      done := done || to_jsonb(i);
    exception when others then
      failed := failed || jsonb_build_object('id', i, 'error', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('done', done, 'failed', failed);
end $$;

create or replace function api.admin_view_as(p_username text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare u uuid; v text := lower(btrim(coalesce(p_username,'')));
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_view_as', 30);
  select id into u from app.profiles where lower(username) = ltrim(v,'@');
  if u is null then raise exception 'unknown member' using errcode='22023'; end if;
  return jsonb_build_object(
    'profile', api.public_profile(ltrim(v,'@')),
    'standing', app.standing_of(u),
    'roles', coalesce((select jsonb_agg(role) from app.roles where user_id = u), '[]'::jsonb),
    'trust', jsonb_build_object('points', app.trust_points(u), 'level', app.trust_level(app.trust_points(u))),
    'posts', (select count(*) from app.posts where author = u),
    'comments', (select count(*) from app.comments where author = u),
    'unread', (select count(*) from app.notifications where user_id = u and read_at is null),
    'staff_ui_hidden', jsonb_build_array('admin_link', 'moderation_buttons', 'pin_lock_delete', 'bulk_bar'));
end $$;

revoke all on function app.trust_points(uuid), app.trust_add(uuid,int), app.trust_level(int), app.report_priority(), app.archive_removed(text,bigint,bigint) from public, anon, authenticated;
revoke all on function api.trust_of(), api.club_create(text,text), api.admin_archive(int), api.admin_archive_restore(bigint),
  api.appeal_file(bigint,text), api.appeals_mine(), api.admin_appeals(), api.admin_appeal_decide(bigint,text,text),
  api.admin_reports_bulk(bigint[],text,text,int), api.admin_view_as(text) from public, anon;
grant execute on function api.trust_of(), api.club_create(text,text), api.admin_archive(int), api.admin_archive_restore(bigint),
  api.appeal_file(bigint,text), api.appeals_mine(), api.admin_appeals(), api.admin_appeal_decide(bigint,text,text),
  api.admin_reports_bulk(bigint[],text,text,int), api.admin_view_as(text) to authenticated;
notify pgrst, 'reload schema';
