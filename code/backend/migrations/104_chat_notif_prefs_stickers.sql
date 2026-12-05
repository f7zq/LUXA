-- 104: chat batch 3 and notification preferences.
-- A read-only typing view (082's call both heartbeats and answers, so a reader who is not typing saw nothing), local
-- stickers from a closed list the server owns, and the two notification preferences 017 never had: quiet hours that
-- hold a notification instead of dropping it, and grouping of repeated notifications on the same thing.
create table if not exists app.chat_stickers(
  id text primary key check (id ~ '^[a-z_]{2,20}$'),
  ord int not null,
  label text not null check (char_length(label) between 1 and 30));
insert into app.chat_stickers(id,ord,label) values
  ('hi',1,'سلام'),('happy',2,'فرحان'),('wink',3,'غمزة'),('love',4,'حب'),
  ('laugh',5,'ضحك'),('cool',6,'تمام'),('sad',7,'زعلان'),('sleepy',8,'نعسان')
on conflict(id) do update set ord=excluded.ord, label=excluded.label;

alter table app.chat_msgs add column if not exists sticker text references app.chat_stickers(id);

create table if not exists app.notif_settings(
  user_id uuid primary key references auth.users(id) on delete cascade,
  quiet_from int check (quiet_from between 0 and 23),
  quiet_to int check (quiet_to between 0 and 23),
  group_same boolean not null default true);
alter table app.notif_settings enable row level security;
alter table app.notifications add column if not exists held boolean not null default false;

-- Who else is typing in this room right now. Reading never records the reader as typing.
create or replace function api.chat_typing_state(p_room text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if not app.room_ok(p_room,false) then raise exception 'forbidden' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(app.display_of(t.user_id) order by t.at) from app.chat_typing t
    where t.room = p_room and t.user_id <> me and t.at > now() - interval '7 seconds'
      and not exists (select 1 from app.chat_blocks b where b.blocker = me and b.blocked = t.user_id)), '[]'::jsonb);
end $fn$;

-- A sticker is a message whose body is the sticker's own label, so search, purge and moderation see it like any other
-- message; the id must be one of the eight the server lists.
create or replace function api.chat_sticker(p_room text, p_id text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_label text; v_id bigint; nm text; t app.dm_threads;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat',30);
  if not app.room_ok(p_room,true) then raise exception 'forbidden' using errcode='42501'; end if;
  select label into v_label from app.chat_stickers where id = p_id;
  if v_label is null then raise exception 'bad sticker' using errcode='22023'; end if;
  insert into app.chat_msgs(room,author,body,sticker) values(p_room,me,v_label,p_id) returning id into v_id;
  if p_room like 'dm:%' then
    select coalesce(display_name,username) into nm from app.profiles where id = me;
    select * into t from app.dm_threads where id = substr(p_room,4)::bigint;
    perform app.notify(case when t.a=me then t.b else t.a end,'dm',coalesce(nm,'?'),p_room);
  end if;
  return jsonb_build_object('id',v_id);
end $fn$;

create or replace function api.chat_stickers() returns jsonb language sql stable security definer set search_path='' as $fn$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'label',label) order by ord),'[]'::jsonb) from app.chat_stickers;
$fn$;

-- Quiet hours hold a notification instead of dropping it: the row is written and marked held, it does not count in the
-- unread badge and makes no sound, and the next list call after the window ends releases it. Account and safety kinds
-- (system, report) never hold.
create or replace function app.quiet_now(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select case when s.quiet_from is null or s.quiet_to is null then false
    when s.quiet_from = s.quiet_to then false
    when s.quiet_from < s.quiet_to then extract(hour from (now() at time zone 'Africa/Cairo'))::int between s.quiet_from and s.quiet_to - 1
    else extract(hour from (now() at time zone 'Africa/Cairo'))::int >= s.quiet_from
      or extract(hour from (now() at time zone 'Africa/Cairo'))::int < s.quiet_to end
   from app.notif_settings s where s.user_id = p_user), false);
$$;

create or replace function app.notify(p_user uuid, p_kind text, p_body text, p_ref text default null) returns void language plpgsql security definer set search_path='' as $$
begin
  if p_user is null or p_user = auth.uid() then return; end if;
  if exists (select 1 from app.notif_prefs where user_id=p_user and kind=p_kind and muted) then return; end if;
  insert into app.notifications(user_id,kind,body,ref,held)
    values(p_user,p_kind,left(p_body,200),p_ref,
      p_kind not in ('system','report') and app.quiet_now(p_user));
end $$;

create or replace function api.notif_prefs_get() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return coalesce((select jsonb_build_object('quiet_from',quiet_from,'quiet_to',quiet_to,'group_same',group_same)
    from app.notif_settings where user_id=me),
    jsonb_build_object('quiet_from',null,'quiet_to',null,'group_same',true));
end $$;

create or replace function api.notif_prefs_set(p_quiet_from int, p_quiet_to int, p_group boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('notif_prefs',20);
  if (p_quiet_from is null) <> (p_quiet_to is null) then raise exception 'bad window' using errcode='22023'; end if;
  if p_quiet_from is not null and (p_quiet_from not between 0 and 23 or p_quiet_to not between 0 and 23) then
    raise exception 'bad window' using errcode='22023';
  end if;
  insert into app.notif_settings(user_id,quiet_from,quiet_to,group_same)
    values(me,p_quiet_from,p_quiet_to,coalesce(p_group,true))
    on conflict(user_id) do update set quiet_from=excluded.quiet_from, quiet_to=excluded.quiet_to, group_same=excluded.group_same;
  return api.notif_prefs_get();
end $$;

create or replace function api.notif_read_group(p_ids bigint[]) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('notif_read',60);
  update app.notifications set read_at=now() where user_id=me and read_at is null and id = any(coalesce(p_ids,'{}'::bigint[]));
end $$;

create or replace function api.notif_list() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_group boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.notif_sweep();
  update app.notifications set held = false where user_id = me and held and not app.quiet_now(me);
  select coalesce((select group_same from app.notif_settings where user_id=me), true) into v_group;
  return jsonb_build_object(
    'unread',(select count(*) from app.notifications where user_id=me and read_at is null and not held),
    'held',(select count(*) from app.notifications where user_id=me and read_at is null and held),
    'muted',coalesce((select jsonb_agg(kind) from app.notif_prefs where user_id=me and muted),'[]'::jsonb),
    'prefs',api.notif_prefs_get(),
    'items',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'kind',g.kind,'body',g.body,'ref',g.ref,'at',g.at,
        'read',g.all_read,'held',g.all_held,'n',g.cnt,'ids',g.ids) order by g.id desc)
      from (
        select max(q.id) as id, q.kind, max(q.body) as body, q.ref, max(q.created_at) as at,
               bool_and(q.read_at is not null) as all_read, bool_and(q.held) as all_held,
               count(*)::int as cnt, array_agg(q.id order by q.id) as ids
        from (select * from app.notifications where user_id=me order by id desc limit 50) q
        group by case when v_group and q.kind in ('comment','reply','mention','follow')
                 then q.kind || '|' || coalesce(q.ref,'') else q.id::text end, q.kind, q.ref
      ) g),'[]'::jsonb));
end $$;

-- The room list now carries the sticker id, so the page can draw the sticker art instead of the label text.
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
      'fwd',m.fwd_name,'sticker',m.sticker,'poll',case when pl.msg_id is null then null else app.poll_state(m.id, me) end,
      'role',(select r.role from app.roles r where r.user_id=m.author and r.role in ('owner','admin','moderator') order by r.role limit 1)) j
    from app.chat_msgs m left join app.chat_polls pl on pl.msg_id = m.id
    where m.room=p_room and m.id>p_after
      and (m.author is null or not exists (select 1 from app.chat_blocks b where b.blocker=me and b.blocked=m.author))
    order by m.id desc limit 100) q),'[]'::jsonb));
end $function$;

revoke execute on function api.chat_typing_state(text), api.chat_sticker(text,text), api.chat_stickers(), api.notif_prefs_get(), api.notif_prefs_set(int,int,boolean), api.notif_read_group(bigint[]) from public, anon;
grant execute on function api.chat_typing_state(text), api.chat_sticker(text,text), api.chat_stickers(), api.notif_prefs_get(), api.notif_prefs_set(int,int,boolean), api.notif_read_group(bigint[]) to authenticated;
revoke execute on function app.quiet_now(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
