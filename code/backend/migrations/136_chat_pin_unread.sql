-- 136: chat, two small gaps from the plan audit (item 10). A member can pin a private chat to the top of his list, and
-- opening a private chat says where the first unread message is so the page can jump to it. Both are the reader's own:
-- nothing here changes who may read or write a room.
create table if not exists app.chat_pins(
  user_id uuid not null references auth.users(id) on delete cascade,
  room text not null check (room ~ '^dm:[0-9]+$'),
  at timestamptz not null default now(),
  primary key (user_id, room));
alter table app.chat_pins enable row level security;

create or replace function api.chat_room_pin(p_room text, p_on boolean)
returns void language plpgsql volatile security definer set search_path='' as $fn$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if p_room is null or p_room !~ '^dm:[0-9]+$' then raise exception 'bad room' using errcode='22023'; end if;
  perform app.rate_limit('chat_room_pin',20);
  if not app.room_ok(p_room,false) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_on then
    if (select count(*) from app.chat_pins where user_id=me and room<>p_room) >= 5 then raise exception 'pin limit' using errcode='22023'; end if;
    insert into app.chat_pins(user_id,room) values(me,p_room) on conflict do nothing;
  else
    delete from app.chat_pins where user_id=me and room=p_room;
  end if;
end $fn$;
revoke all on function api.chat_room_pin(text,boolean) from public, anon;
grant execute on function api.chat_room_pin(text,boolean) to authenticated;

-- The list now carries the pin and puts pinned chats first.
create or replace function api.chat_rooms() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if coalesce((select p.kids_mode from app.profiles p where p.id=me),false) then
    return jsonb_build_object('rooms','[]'::jsonb,'alerts',case when app.is_role('owner') or app.is_role('admin') then (select count(*) from app.owner_alerts where handled_at is null) else 0 end,'kids',true);
  end if;
  return jsonb_build_object('rooms',coalesce((select jsonb_agg(jsonb_build_object('room','dm:'||t.id,'status',t.status,'incoming',t.b=me,
      'with',app.display_of(case when t.a=me then t.b else t.a end),
      'pinned',exists(select 1 from app.chat_pins pn where pn.user_id=me and pn.room='dm:'||t.id),
      'unread',(select count(*) from app.chat_msgs m where m.room='dm:'||t.id and m.seen_at is null and m.author is distinct from me))
      order by exists(select 1 from app.chat_pins pn where pn.user_id=me and pn.room='dm:'||t.id) desc, t.id desc)
    from app.dm_threads t where me in (t.a,t.b) and t.status<>'declined'),'[]'::jsonb),
    'alerts',case when app.is_role('owner') or app.is_role('admin') then (select count(*) from app.owner_alerts where handled_at is null) else 0 end);
end $$;
revoke execute on function api.chat_rooms() from public, anon;
grant execute on function api.chat_rooms() to authenticated;

-- Opening a private chat also answers with the first message the reader had not seen, read before the seen mark is written.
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
      'fwd',m.fwd_name,'sticker',m.sticker,'poll',case when pl.msg_id is null then null else app.poll_state(m.id, me) end,
      'role',(select r.role from app.roles r where r.user_id=m.author and r.role in ('owner','admin','moderator') order by r.role limit 1)) j
    from app.chat_msgs m left join app.chat_polls pl on pl.msg_id = m.id
    where m.room=p_room and m.id>p_after
      and (m.author is null or not exists (select 1 from app.chat_blocks b where b.blocker=me and b.blocked=m.author))
    order by m.id desc limit 100) q),'[]'::jsonb));
end $function$;
revoke execute on function api.chat_list(text,bigint) from public, anon;
grant execute on function api.chat_list(text,bigint) to authenticated;
notify pgrst, 'reload schema';
