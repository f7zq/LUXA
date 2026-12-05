-- 147: the public room shows each writer's level next to the name (mock-19). Built on the newest chat_list (137), so the
-- poll, sticker, image, starred and first_unread fields stay exactly as they are. The level is added to the author object
-- here rather than inside app.display_of, so every other screen keeps the payload it already has.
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
      'reply_to',m.reply_to,'author',case when m.author is null then jsonb_build_object('username','luxa','name','LUXA')
        else app.display_of(m.author) || jsonb_build_object('level', app.my_level(m.author)) end,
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
notify pgrst, 'reload schema';
