-- 081: chat, part one of the phase 7 gaps. A member can mark a message with a star and find it again; the room
-- list carries the mark. Nothing here changes who may read a room: the star is the reader's own bookmark.
create table if not exists app.chat_stars(
  user_id uuid not null references auth.users(id) on delete cascade,
  msg_id bigint not null references app.chat_msgs(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, msg_id));

alter table app.chat_stars enable row level security;

create or replace function api.chat_star(p_id bigint, p_on boolean)
returns boolean language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_room text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select room into v_room from app.chat_msgs where id = p_id;
  if v_room is null then raise exception 'not found' using errcode='22023'; end if;
  if not app.room_ok(v_room, false) then raise exception 'forbidden' using errcode='42501'; end if;
  if coalesce(p_on, true) then
    insert into app.chat_stars(user_id, msg_id) values (me, p_id) on conflict do nothing;
  else
    delete from app.chat_stars where user_id = me and msg_id = p_id;
  end if;
  return coalesce(p_on, true);
end $fn$;
revoke all on function api.chat_star(bigint, boolean) from public, anon;
grant execute on function api.chat_star(bigint, boolean) to authenticated;

create or replace function api.chat_list(p_room text, p_after bigint default 0)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if not app.room_ok(p_room,false) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_room like 'dm:%' then update app.chat_msgs set seen_at=now() where room=p_room and seen_at is null and author is distinct from me; end if;
  perform app.chat_sweep();
  return jsonb_build_object('items',coalesce((select jsonb_agg(j order by (j->>'id')::bigint) from (
    select jsonb_build_object('id',m.id,'body',m.body,'at',m.created_at,'edited',m.edited_at is not null,'pinned',m.pinned,'bot',m.author is null,'mine',m.author=me,
      'reply_to',m.reply_to,'author',case when m.author is null then jsonb_build_object('username','luxa','name','LUXA') else app.display_of(m.author) end,
      'starred',exists(select 1 from app.chat_stars s where s.msg_id=m.id and s.user_id=me),
      'role',(select r.role from app.roles r where r.user_id=m.author and r.role in ('owner','admin','moderator') order by r.role limit 1)) j
    from app.chat_msgs m where m.room=p_room and m.id>p_after
      and (m.author is null or not exists (select 1 from app.chat_blocks b where b.blocker=me and b.blocked=m.author))
    order by m.id desc limit 100) q),'[]'::jsonb));
end $function$;

notify pgrst, 'reload schema';
