-- 159: owner-controlled file-storage quota and per-feature upload switches.
-- The 500 MiB quota covers objects in Supabase Storage, not database rows or the deployed application bundle.
create table if not exists app.resource_control (
  id smallint primary key default 1 check (id = 1),
  quota_bytes bigint not null default 524288000 check (quota_bytes between 104857600 and 52428800000),
  chat_images_enabled boolean not null default false,
  receipts_enabled boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into app.resource_control(id) values (1) on conflict(id) do nothing;
alter table app.resource_control enable row level security;
revoke all on app.resource_control from public, anon, authenticated;

create table if not exists app.resource_upload_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket_id text not null check (bucket_id in ('chat-images','receipts')),
  object_path text not null,
  bytes bigint not null check (bytes > 0),
  expires_at timestamptz not null default now() + interval '10 minutes',
  created_at timestamptz not null default now(),
  unique(bucket_id, object_path)
);
create index if not exists resource_upload_reservations_expiry on app.resource_upload_reservations(expires_at);
alter table app.resource_upload_reservations enable row level security;
revoke all on app.resource_upload_reservations from public, anon, authenticated;

create or replace function api.admin_resource_settings() returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare c app.resource_control; v_used bigint := 0; v_reserved bigint := 0; v_unmeasured bigint := 0; v_tracked boolean := false;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_resource_settings',30);
  select * into c from app.resource_control where id=1;
  select coalesce(sum(bytes),0) into v_reserved from app.resource_upload_reservations where expires_at>now();
  if to_regclass('storage.objects') is not null then
    execute $q$
      select coalesce(sum(case when metadata->>'size' ~ '^[0-9]+$' then (metadata->>'size')::bigint else 0 end),0),
             count(*) filter (where coalesce(metadata->>'size','') !~ '^[0-9]+$')
      from storage.objects
    $q$ into v_used, v_unmeasured;
    v_tracked := v_unmeasured=0;
  end if;
  return jsonb_build_object(
    'quota_bytes',c.quota_bytes,
    'quota_mb',round(c.quota_bytes::numeric/1048576)::int,
    'used_bytes',v_used+v_reserved,
    'object_bytes',v_used,
    'reserved_bytes',v_reserved,
    'usage_tracked',v_tracked,
    'unmeasured_objects',v_unmeasured,
    'chat_images_enabled',c.chat_images_enabled,
    'receipts_enabled',c.receipts_enabled,
    'updated_at',c.updated_at
  );
end $$;

create or replace function api.admin_resource_set(p_key text, p_value text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_mb int; v_enabled boolean; v_unmeasured bigint := 0;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_resource_set',20);
  if p_key='quota_mb' then
    if coalesce(p_value,'') !~ '^[0-9]{1,5}$' then raise exception 'bad quota' using errcode='22023'; end if;
    v_mb := p_value::int;
    if v_mb not between 100 and 50000 then raise exception 'quota out of range' using errcode='22023'; end if;
    update app.resource_control set quota_bytes=v_mb::bigint*1048576, updated_by=auth.uid(), updated_at=now() where id=1;
  elsif p_key in ('chat_images_enabled','receipts_enabled') then
    if p_value is null or p_value not in ('true','false') then raise exception 'bad toggle' using errcode='22023'; end if;
    v_enabled := p_value='true';
    if v_enabled then
      if to_regclass('storage.objects') is null then raise exception 'storage usage unavailable' using errcode='55000'; end if;
      execute 'select count(*) from storage.objects where coalesce(metadata->>''size'','''') !~ ''^[0-9]+$''' into v_unmeasured;
      if v_unmeasured>0 then raise exception 'storage usage unavailable' using errcode='55000'; end if;
    end if;
    if p_key='chat_images_enabled' then
      update app.resource_control set chat_images_enabled=v_enabled, updated_by=auth.uid(), updated_at=now() where id=1;
    else
      update app.resource_control set receipts_enabled=v_enabled, updated_by=auth.uid(), updated_at=now() where id=1;
    end if;
  else
    raise exception 'unknown resource setting' using errcode='22023';
  end if;
  perform app.log_admin('resource_set',p_key,p_value);
  return api.admin_resource_settings();
end $$;

-- Reserve bytes before the upload. The table lock serializes quota checks, so concurrent uploads cannot all spend
-- the same remaining space. A reservation expires after ten minutes if a browser disappears mid-upload.
create or replace function api.resource_upload_reserve(p_kind text, p_size bigint, p_object_path text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid(); c app.resource_control; v_bucket text; v_max bigint; v_enabled boolean;
  v_used bigint := 0; v_unmeasured bigint := 0; v_existing bigint := 0; v_reserved bigint := 0;
  v_current bigint := 0; v_id uuid; v_order uuid;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('resource_upload_reserve',30);
  select * into c from app.resource_control where id=1;
  if p_kind='chat_image' then
    if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
    perform app.require_staff_aal2();
    v_bucket:='chat-images'; v_max:=2097152; v_enabled:=c.chat_images_enabled;
  elsif p_kind='receipt' then v_bucket:='receipts'; v_max:=5242880; v_enabled:=c.receipts_enabled;
  else raise exception 'unknown upload kind' using errcode='22023'; end if;
  if not v_enabled then return jsonb_build_object('allowed',false,'reason','disabled'); end if;
  if p_size is null or p_size<1 or p_size>v_max then return jsonb_build_object('allowed',false,'reason','too_big'); end if;
  if p_object_path is null or p_object_path !~ ('^'||me::text||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$') then
    raise exception 'bad object path' using errcode='22023';
  end if;
  if p_kind='receipt' then
    v_order := split_part(split_part(p_object_path,'/',2),'.',1)::uuid;
    if not exists(select 1 from app.payment_orders where id=v_order and user_id=me and status='pending') then
      return jsonb_build_object('allowed',false,'reason','invalid_order');
    end if;
  end if;
  if to_regclass('storage.objects') is null then return jsonb_build_object('allowed',false,'reason','usage_unavailable'); end if;

  lock table app.resource_upload_reservations in exclusive mode;
  delete from app.resource_upload_reservations where expires_at<=now();
  if exists(select 1 from app.resource_upload_reservations where bucket_id=v_bucket and object_path=p_object_path and expires_at>now()) then
    return jsonb_build_object('allowed',false,'reason','upload_in_progress');
  end if;
  execute $q$
    select coalesce(sum(case when metadata->>'size' ~ '^[0-9]+$' then (metadata->>'size')::bigint else 0 end),0),
           count(*) filter (where coalesce(metadata->>'size','') !~ '^[0-9]+$'),
           coalesce(max(case when bucket_id=$2 and name=$1 and metadata->>'size' ~ '^[0-9]+$' then (metadata->>'size')::bigint else 0 end),0)
    from storage.objects
  $q$ into v_used, v_unmeasured, v_existing using p_object_path, v_bucket;
  if v_unmeasured>0 then return jsonb_build_object('allowed',false,'reason','usage_unavailable'); end if;
  select coalesce(sum(bytes),0) into v_reserved from app.resource_upload_reservations where expires_at>now();
  v_current := greatest(0,v_used-v_existing)+v_reserved;
  if v_current+p_size>c.quota_bytes then
    return jsonb_build_object('allowed',false,'reason','quota','used_bytes',v_current,'quota_bytes',c.quota_bytes);
  end if;
  insert into app.resource_upload_reservations(user_id,bucket_id,object_path,bytes)
    values(me,v_bucket,p_object_path,p_size) returning id into v_id;
  return jsonb_build_object('allowed',true,'reservation',v_id,'used_bytes',v_current+p_size,'quota_bytes',c.quota_bytes);
end $$;

create or replace function api.resource_upload_finish(p_reservation uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  delete from app.resource_upload_reservations where id=p_reservation and user_id=me;
  get diagnostics n = row_count;
  return jsonb_build_object('finished',n=1);
end $$;

-- Storage RLS also requires the reservation, so callers cannot bypass the quota by uploading directly to Supabase.
-- The metadata size must match the reservation, preventing a client from reserving a small file and sending a larger one.
create or replace function api.resource_storage_may_upload(p_bucket text, p_name text, p_metadata jsonb)
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and p_bucket in ('chat-images','receipts') and exists(
    select 1 from app.resource_upload_reservations r
    where r.user_id=auth.uid() and r.bucket_id=p_bucket and r.object_path=p_name and r.expires_at>now()
      and r.bytes=case when coalesce(p_metadata->>'size','') ~ '^[0-9]+$' then (p_metadata->>'size')::bigint else -1 end
  )
$$;

do $outer$ begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists chat_images_insert on storage.objects;
    create policy chat_images_insert on storage.objects for insert to authenticated
      with check (bucket_id='chat-images' and (storage.foldername(name))[1]=auth.uid()::text
        and api.chat_image_may_upload() and api.resource_storage_may_upload('chat-images',name,metadata));

    drop policy if exists receipts_insert on storage.objects;
    create policy receipts_insert on storage.objects for insert to authenticated
      with check (bucket_id='receipts' and (storage.foldername(name))[1]=auth.uid()::text
        and api.resource_storage_may_upload('receipts',name,metadata));

    drop policy if exists receipts_update on storage.objects;
    create policy receipts_update on storage.objects for update to authenticated
      using (bucket_id='receipts' and (storage.foldername(name))[1]=auth.uid()::text)
      with check (bucket_id='receipts' and (storage.foldername(name))[1]=auth.uid()::text
        and api.resource_storage_may_upload('receipts',name,metadata));
  end if;
end $outer$;

revoke all on function api.admin_resource_settings() from public, anon;
revoke all on function api.admin_resource_set(text,text) from public, anon;
revoke all on function api.resource_upload_reserve(text,bigint,text) from public, anon;
revoke all on function api.resource_upload_finish(uuid) from public, anon;
revoke all on function api.resource_storage_may_upload(text,text,jsonb) from public, anon;
grant execute on function api.admin_resource_settings() to authenticated;
grant execute on function api.admin_resource_set(text,text) to authenticated;
grant execute on function api.resource_upload_reserve(text,bigint,text) to authenticated;
grant execute on function api.resource_upload_finish(uuid) to authenticated;
grant execute on function api.resource_storage_may_upload(text,text,jsonb) to authenticated;

notify pgrst, 'reload schema';
