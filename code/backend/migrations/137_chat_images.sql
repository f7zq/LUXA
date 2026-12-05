-- 137: chat images for the team only (plan: "chat images for moderators and the owner only"). A staff member sends one image
-- into any room he may write in; every reader of that room sees it. The picture itself sits in a private bucket and is
-- served by the thin /api/chat-image route, which asks the server whether the reader may open that room first.
-- Voice messages stay refused. The size and type limits live on the bucket (2 MB; jpeg, png, webp).
alter table app.chat_msgs add column if not exists image text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='chat_msgs_image_path') then
    alter table app.chat_msgs add constraint chat_msgs_image_path check (image is null or image ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$');
  end if;
end $$;

create or replace function api.chat_image_send(p_room text, p_path text, p_caption text default null)
returns jsonb language plpgsql volatile security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_id bigint; v_body text; t app.dm_threads; nm text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('chat_image',20);
  if not app.room_ok(p_room,true) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_path is null or p_path !~ ('^' || me::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$') then raise exception 'bad image' using errcode='22023'; end if;
  v_body := btrim(coalesce(p_caption,''));
  if char_length(v_body) > 200 then raise exception 'bad body' using errcode='22023'; end if;
  if v_body = '' then v_body := 'Image'; end if;
  insert into app.chat_msgs(room,author,body,image) values(p_room,me,v_body,p_path) returning id into v_id;
  if p_room like 'dm:%' then
    select coalesce(display_name,username) into nm from app.profiles where id = me;
    select * into t from app.dm_threads where id = substr(p_room,4)::bigint;
    perform app.notify(case when t.a=me then t.b else t.a end,'dm',coalesce(nm,'?'),p_room);
  end if;
  return jsonb_build_object('id',v_id);
end $fn$;

-- The route asks here before it fetches the file: the answer is the storage path, and only when this reader may read that room.
create or replace function api.chat_image_open(p_msg bigint)
returns text language plpgsql stable security definer set search_path='' as $fn$
declare me uuid := auth.uid(); m app.chat_msgs;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select * into m from app.chat_msgs where id=p_msg and image is not null;
  if not found or not app.room_ok(m.room,false) then raise exception 'forbidden' using errcode='42501'; end if;
  if m.author is not null and exists (select 1 from app.chat_blocks b where b.blocker=me and b.blocked=m.author) then raise exception 'forbidden' using errcode='42501'; end if;
  return m.image;
end $fn$;
revoke all on function api.chat_image_send(text,text,text), api.chat_image_open(bigint) from public, anon;
grant execute on function api.chat_image_send(text,text,text), api.chat_image_open(bigint) to authenticated;

create or replace function api.chat_list(p_room text, p_after bigint default 0)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare me uuid := auth.uid(); v_first bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if not app.room_ok(p_room,false) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_room like 'dm:%' then
    select min(m.id) into v_first from app.chat_msgs m where m.room=p_room and m.seen_at is null and m.author is distinct from me;
    update app.chat_msgs set seen_at=now() where room=p_room and seen_at is null and author is distinct from me;
  end if;
  perform app.chat_sweep();
  return jsonb_build_object('first_unread',v_first,'items',coalesce((select jsonb_agg(j order by (j->>'id')::bigint) from (
    select jsonb_build_object('id',m.id,'body',m.body,'at',m.created_at,'edited',m.edited_at is not null,'pinned',m.pinned,'bot',m.author is null,'mine',m.author=me,
      'reply_to',m.reply_to,'author',case when m.author is null then jsonb_build_object('username','luxa','name','LUXA') else app.display_of(m.author) end,
      'starred',exists(select 1 from app.chat_stars s where s.msg_id=m.id and s.user_id=me),
      'fwd',m.fwd_name,'image',m.image is not null,'sticker',m.sticker,'poll',case when pl.msg_id is null then null else app.poll_state(m.id, me) end,
      'role',(select r.role from app.roles r where r.user_id=m.author and r.role in ('owner','admin','moderator') order by r.role limit 1)) j
    from app.chat_msgs m left join app.chat_polls pl on pl.msg_id = m.id
    where m.room=p_room and m.id>p_after
      and (m.author is null or not exists (select 1 from app.chat_blocks b where b.blocker=me and b.blocked=m.author))
    order by m.id desc limit 100) q),'[]'::jsonb));
end $function$;
revoke execute on function api.chat_list(text,bigint) from public, anon;
grant execute on function api.chat_list(text,bigint) to authenticated;

-- A storage policy runs as the caller, who cannot run functions in the app schema, so the policy asks this one in api.
create or replace function api.chat_image_may_upload() returns boolean language sql stable security definer set search_path='' as $fn$
  select auth.uid() is not null and (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator'));
$fn$;
revoke all on function api.chat_image_may_upload() from public, anon;
grant execute on function api.chat_image_may_upload() to authenticated;

-- The private bucket and its policies exist only where the storage schema does (staging and production, not the PGlite harness).
do $outer$ begin
  if to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('chat-images','chat-images',false,2097152,array['image/jpeg','image/png','image/webp'])
    on conflict (id) do update set public=false, file_size_limit=2097152, allowed_mime_types=excluded.allowed_mime_types;
    drop policy if exists chat_images_insert on storage.objects;
    create policy chat_images_insert on storage.objects for insert to authenticated
      with check (bucket_id='chat-images' and (storage.foldername(name))[1] = auth.uid()::text
                  and api.chat_image_may_upload());
    -- The path is a random id that only comes back from api.chat_image_open, so reading it needs a signed-in session and the route's check.
    drop policy if exists chat_images_read on storage.objects;
    create policy chat_images_read on storage.objects for select to authenticated using (bucket_id='chat-images');
  end if;
end $outer$;
notify pgrst, 'reload schema';
