-- 058: notifications had no retention at all: every row ever written stayed forever, and the read only ever showed the
-- newest fifty. A sweep now runs on the same call the list already makes (the chat list works the same way): a
-- notification that was read goes after 90 days, and any notification goes after a year, read or not.
create or replace function app.notif_sweep() returns void language plpgsql security definer set search_path='' as $$
declare keep_read int := app.setting('notif_read_days',90); keep_all int := app.setting('notif_max_days',365);
begin
  delete from app.notifications
    where (read_at is not null and created_at < now() - make_interval(days => keep_read))
       or created_at < now() - make_interval(days => keep_all);
end $$;

create or replace function api.notif_list() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.notif_sweep();
  return jsonb_build_object('unread',(select count(*) from app.notifications where user_id=me and read_at is null),
    'muted',coalesce((select jsonb_agg(kind) from app.notif_prefs where user_id=me and muted),'[]'::jsonb),
    'items',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'body',n.body,'ref',n.ref,'at',n.created_at,'read',n.read_at is not null) order by n.id desc)
      from (select * from app.notifications where user_id=me order by id desc limit 50) n),'[]'::jsonb));
end $$;

revoke execute on function api.notif_list() from public, anon;
grant execute on function api.notif_list() to authenticated;

revoke execute on function app.notif_sweep() from public, anon, authenticated;
