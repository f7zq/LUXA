-- 139: two staff views from the plan audit (item 14). The inactive-member list says who has not been seen for a number of days,
-- and the member file puts one person's supervision facts in one answer: standing, activity, reports, actions, appeals.
-- Both are staff only, at aal2, rate limited, read only, and carry no email, phone or device hash.
create or replace function app.last_active(p_user uuid) returns timestamptz language sql stable security definer set search_path='' as $fn$
  select greatest(
    (select at from app.presence where user_id = p_user),
    (select last_sign_in_at from auth.users where id = p_user),
    (select max(day)::timestamptz from app.daily_activity where user_id = p_user),
    (select max(created_at) from app.posts where author = p_user));
$fn$;
revoke all on function app.last_active(uuid) from public, anon, authenticated;

create or replace function api.admin_inactive_members(p_days int default 14)
returns jsonb language plpgsql volatile security definer set search_path='' as $fn$
declare v_days int := least(greatest(coalesce(p_days,14),3),365);
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_inactive',30);
  return jsonb_build_object('days',v_days,'items',coalesce((select jsonb_agg(j order by (j->>'days_idle')::int desc) from (
    select jsonb_build_object('username',p.username,'name',p.display_name,'joined',p.created_at,'last_active',a.la,
      'days_idle',extract(day from now() - coalesce(a.la, p.created_at))::int) j
    from app.profiles p
    cross join lateral (select app.last_active(p.id) la) a
    where p.completed
      and not exists (select 1 from app.roles r where r.user_id = p.id)
      and coalesce(a.la, p.created_at) < now() - make_interval(days => v_days)
    order by coalesce(a.la, p.created_at) asc limit 100) q),'[]'::jsonb));
end $fn$;

create or replace function api.admin_member_file(p_username text)
returns jsonb language plpgsql volatile security definer set search_path='' as $fn$
declare u uuid; v text := lower(btrim(coalesce(p_username,''))); p app.profiles; la timestamptz;
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_member_file',30);
  select * into p from app.profiles where lower(username) = ltrim(v,'@');
  if p.id is null then raise exception 'unknown member' using errcode='22023'; end if;
  u := p.id;
  la := app.last_active(u);
  return jsonb_build_object(
    'member', app.display_of(u),
    'joined', p.created_at,
    'last_active', la,
    'days_idle', extract(day from now() - coalesce(la, p.created_at))::int,
    'standing', app.standing_of(u),
    'roles', coalesce((select jsonb_agg(role) from app.roles where user_id = u), '[]'::jsonb),
    'trust', jsonb_build_object('points', app.trust_points(u), 'level', app.trust_level(app.trust_points(u))),
    'posts', (select count(*) from app.posts where author = u),
    'comments', (select count(*) from app.comments where author = u),
    'reports_against', jsonb_build_object('total', (select count(*) from app.reports where target_user = u),
      'open', (select count(*) from app.reports where target_user = u and status <> 'closed')),
    'reports_filed', (select count(*) from app.reports where reporter = u),
    'actions', coalesce((select jsonb_object_agg(action, n) from (select action, count(*) n from app.mod_actions where target_user = u group by action) x), '{}'::jsonb),
    'recent_actions', coalesce((select jsonb_agg(jsonb_build_object('action', a.action, 'reason', a.reason, 'days', a.days, 'at', a.created_at, 'by', app.display_of(a.actor)) order by a.id desc)
      from (select * from app.mod_actions where target_user = u order by id desc limit 10) a), '[]'::jsonb),
    'appeals_open', (select count(*) from app.appeals where user_id = u and status = 'open'),
    'language_warnings', coalesce((select n from app.chat_warnings where user_id = u), 0),
    'devices', (select count(*) from app.devices where user_id = u));
end $fn$;
revoke all on function api.admin_inactive_members(int), api.admin_member_file(text) from public, anon;
grant execute on function api.admin_inactive_members(int), api.admin_member_file(text) to authenticated;
notify pgrst, 'reload schema';
