-- 101: one device that signed into more than one account is the signal the owner asked for. The panel reads the
-- clusters and decides; nothing here bans anyone automatically. A member is anyone who is not staff: the role table
-- does not always carry a plain 'user' row, so staff are excluded rather than members required.
create or replace function api.admin_duplicates() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_duplicates', 20);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'device', left(g.hash, 8),
        'users', g.users,
        'size', jsonb_array_length(g.users)) order by jsonb_array_length(g.users) desc, g.last_seen desc)
    from (
      select d.hash,
             max(d.last_seen) as last_seen,
             jsonb_agg(jsonb_build_object('username', p.username, 'name', p.display_name,
               'joined', p.created_at, 'seen', d.last_seen) order by d.last_seen desc) as users
        from app.devices d
        join app.profiles p on p.id = d.user_id
       where not exists (select 1 from app.blocked_devices b where b.hash = d.hash)
         and not exists (select 1 from app.roles r where r.user_id = d.user_id and r.role in ('owner','admin','moderator'))
       group by d.hash
      having count(distinct d.user_id) > 1
    ) g), '[]'::jsonb);
end $$;

revoke all on function api.admin_duplicates() from public, anon;
grant execute on function api.admin_duplicates() to authenticated;
notify pgrst, 'reload schema';
