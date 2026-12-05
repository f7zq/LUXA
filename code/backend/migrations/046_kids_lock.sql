-- 046_kids_lock.sql — the owner's decision (relayed 4 Dec 12:33 AM): a newly registered kids account sees a lock over
-- the whole site, and the lock lifts only when the kids package is active on that account, either by payment or by the
-- owner assigning it from the panel. The lock is computed on the server, so the interface cannot be talked out of it.
-- Idempotent.

create or replace function app.kids_locked(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select p.kids_mode and not exists (
      select 1 from app.subscriptions s where s.user_id = p.id and s.expires_at > now())
    from app.profiles p where p.id = p_user), false)
$$;

create or replace function api.me() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p app.profiles; rl text[];
begin
  select * into p from app.profiles where id=auth.uid();
  select coalesce(array_agg(role),'{}') into rl from app.roles where user_id=auth.uid();
  return jsonb_build_object('id',auth.uid(),'username',p.username,'display_name',p.display_name,'avatar_key',p.avatar_key,
    'country',p.country,'governorate',p.governorate,'hide_location',p.hide_location,'kids_mode',p.kids_mode,
    'completed',coalesce(p.completed,false),'roles',rl,
    'locked',app.kids_locked(auth.uid()),
    'lock_reason',case when app.kids_locked(auth.uid()) then 'kids_package' else null end);
end $$;

-- The one page a locked account may read: what the lock is and how it lifts. Nothing else is served to it.
create or replace function api.kids_lock_info() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('locked', app.kids_locked(me),
    'plans', coalesce((select jsonb_agg(jsonb_build_object('code', p.code, 'months', p.months, 'price', p.price_egp, 'name', p.name_ar) order by p.months)
      from app.plans p where p.active and p.segment = 'under18'), '[]'::jsonb));
end $$;

revoke execute on function api.kids_lock_info() from public, anon;
grant execute on function api.kids_lock_info() to authenticated;
