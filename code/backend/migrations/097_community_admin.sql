-- 097: the community controls the owner panel needs. The panel picks a member by the name people know (@username), not by
-- an id nobody types, and it reads the pending queue in one call instead of five.
drop function if exists api.admin_community_set(text,text,text,uuid);

create or replace function api.admin_community_set(p_kind text, p_a text, p_b text default null, p_username text default null)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); u uuid;
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_community_set', 30);
  if p_username is not null and btrim(p_username) <> '' then
    select id into u from app.profiles where lower(username)=lower(btrim(ltrim(p_username,'@')));
    if u is null then raise exception 'unknown member' using errcode='22023'; end if;
  end if;
  if p_kind='club' then
    if p_a !~ '^[a-z0-9-]{3,30}$' or char_length(coalesce(p_b,'')) not between 2 and 40 then raise exception 'bad club' using errcode='22023'; end if;
    insert into app.clubs(slug,name_ar,name_en,created_by) values(p_a,p_b,p_b,me) on conflict (slug) do update set name_ar=excluded.name_ar;
  elsif p_kind='discussion' then
    if char_length(coalesce(p_a,'')) not between 3 and 200 then raise exception 'bad topic' using errcode='22023'; end if;
    insert into app.discussions(topic,starts_at,created_by) values(p_a, now() + interval '7 days', me);
  elsif p_kind='story' then
    if p_a is null or p_a !~ '^[0-9]+$' then raise exception 'bad story' using errcode='22023'; end if;
    update app.success_stories set approved=true, approved_by=me where id=p_a::bigint;
  elsif p_kind='month' then
    if u is null then raise exception 'no member' using errcode='22023'; end if;
    insert into app.member_of_month(month,user_id,note,set_by) values(date_trunc('month',now())::date,u,left(coalesce(p_b,''),200),me)
      on conflict (month) do update set user_id=excluded.user_id, note=excluded.note, set_by=excluded.set_by, at=now();
  elsif p_kind='title' then
    if u is null or char_length(coalesce(p_a,'')) not between 2 and 40 then raise exception 'bad title' using errcode='22023'; end if;
    insert into app.titles(user_id,title,granted_by) values(u,p_a,me) on conflict do nothing;
  elsif p_kind='expert' then
    if u is null then raise exception 'no member' using errcode='22023'; end if;
    update app.profiles set expert_in=nullif(left(coalesce(p_a,''),30),'') where id=u;
  else
    raise exception 'bad kind' using errcode='22023';
  end if;
  perform app.log_admin('community_'||p_kind, coalesce(u::text, left(coalesce(p_a,''),60)), left(coalesce(p_b,''),80));
end $$;

create or replace function api.admin_community_state() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_community_state', 60);
  return jsonb_build_object(
    'clubs', coalesce((select jsonb_agg(jsonb_build_object('slug',c.slug,'name_ar',c.name_ar,
        'members',(select count(*) from app.club_members m where m.club_id=c.id)) order by c.id) from app.clubs c),'[]'::jsonb),
    'discussion', (select jsonb_build_object('topic',d.topic,'starts_at',d.starts_at) from app.discussions d order by d.starts_at desc limit 1),
    'pending', coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'author',app.display_of(s.author)) order by s.id)
        from app.success_stories s where not s.approved),'[]'::jsonb),
    'month', (select jsonb_build_object('member',app.display_of(m.user_id),'note',m.note,'month',m.month)
        from app.member_of_month m order by m.month desc limit 1),
    'question', (select jsonb_build_object('question',q.question,'options',q.options,'answer',q.answer)
        from app.daily_questions q where q.day=(now() at time zone 'utc')::date),
    'titles', coalesce((select jsonb_agg(jsonb_build_object('member',app.display_of(t.user_id),'title',t.title) order by t.at desc)
        from (select * from app.titles order by at desc limit 20) t),'[]'::jsonb),
    'experts', coalesce((select jsonb_agg(jsonb_build_object('member',app.display_of(p.id),'expert_in',p.expert_in) order by p.expert_in)
        from app.profiles p where p.expert_in is not null),'[]'::jsonb));
end $$;

revoke all on function api.admin_community_set(text,text,text,text), api.admin_community_state() from public, anon;
grant execute on function api.admin_community_set(text,text,text,text), api.admin_community_state() to authenticated;
notify pgrst, 'reload schema';
