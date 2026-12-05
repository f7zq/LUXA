-- 017_chat_notifications.sql — phase 7: one public English room (last 500 messages), an announcements room (staff write),
-- private chats that need the other person's acceptance (seen messages purge after 24h, unseen after 7 days),
-- a language bot for the public room, per-user blocks, and the notification centre. Text only. Idempotent.

create table if not exists app.dm_threads(
  id bigserial primary key,
  a uuid not null references auth.users(id) on delete cascade,
  b uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  check (a <> b)
);
create unique index if not exists dm_pair_idx on app.dm_threads(least(a,b), greatest(a,b));

create table if not exists app.chat_msgs(
  id bigserial primary key,
  room text not null check (room in ('public','announce') or room ~ '^dm:[0-9]{1,18}$'),
  author uuid references auth.users(id) on delete cascade,   -- null = the language bot
  body text not null check (char_length(body) between 1 and 500),
  reply_to bigint references app.chat_msgs(id) on delete set null,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  seen_at timestamptz
);
create index if not exists chat_room_idx on app.chat_msgs(room, id desc);

create table if not exists app.chat_blocks(
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  primary key (blocker, blocked), check (blocker <> blocked)
);
create table if not exists app.chat_warnings(user_id uuid primary key references auth.users(id) on delete cascade, n int not null default 0);
create table if not exists app.owner_alerts(
  id bigserial primary key, kind text not null, user_id uuid references auth.users(id) on delete set null,
  note text, created_at timestamptz not null default now(), handled_at timestamptz
);
create table if not exists app.notifications(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('comment','reply','mention','follow','report','announce','dm','system')),
  body text not null check (char_length(body) <= 200),
  ref text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notif_user_idx on app.notifications(user_id, id desc);
create table if not exists app.notif_prefs(
  user_id uuid not null references auth.users(id) on delete cascade, kind text not null,
  muted boolean not null default false, primary key (user_id, kind)
);
alter table app.dm_threads enable row level security; alter table app.chat_msgs enable row level security;
alter table app.chat_blocks enable row level security; alter table app.chat_warnings enable row level security;
alter table app.owner_alerts enable row level security; alter table app.notifications enable row level security;
alter table app.notif_prefs enable row level security;

insert into app.settings(key,value) values ('chat_slow_secs',3),('chat_warn_limit',1000),('chat_public_keep',500),('dm_seen_hours',24),('dm_unseen_days',7) on conflict do nothing;

create or replace function app.notify(p_user uuid, p_kind text, p_body text, p_ref text default null) returns void language plpgsql security definer set search_path='' as $$
begin
  if p_user is null or p_user = auth.uid() then return; end if;
  if exists (select 1 from app.notif_prefs where user_id=p_user and kind=p_kind and muted) then return; end if;
  insert into app.notifications(user_id,kind,body,ref) values(p_user,p_kind,left(p_body,200),p_ref);
end $$;

create or replace function app.notify_mentions(p_body text, p_ref text) returns void language plpgsql security definer set search_path='' as $$
declare m text; u uuid;
begin
  for m in select distinct lower(x[1]) from regexp_matches(p_body,'@([[:alnum:]_]{1,30})','g') x limit 5 loop
    select id into u from app.profiles where username=m;
    perform app.notify(u,'mention',coalesce((select display_name from app.profiles where id=auth.uid()),'?'),p_ref);
  end loop;
end $$;

-- Feed events now notify: a comment tells the post author, a reply tells the comment author, a follow tells the followed member, mentions tell the mentioned.
create or replace function api.comment_add(p_post bigint, p_body text, p_parent bigint default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; c app.comments; pc app.comments; nm text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('comment',10);
  select * into v from app.posts where id=p_post and deleted_at is null;
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if v.comments_locked then raise exception 'comments locked' using errcode='42501'; end if;
  p_body := btrim(coalesce(p_body,''));
  if char_length(p_body) not between 1 and 500 then raise exception 'bad body' using errcode='22023'; end if;
  if p_parent is not null then
    select * into pc from app.comments where id=p_parent and post_id=p_post;
    if not found then raise exception 'bad parent' using errcode='22023'; end if;
    if pc.parent_id is not null then p_parent := pc.parent_id; end if;
  end if;
  insert into app.comments(post_id,parent_id,author,body) values(p_post,p_parent,me,p_body) returning * into c;
  select coalesce(display_name,username) into nm from app.profiles where id=me;
  perform app.notify(v.author,'comment',coalesce(nm,'?'),'post:'||p_post);
  if pc.id is not null then perform app.notify(pc.author,'reply',coalesce(nm,'?'),'post:'||p_post); end if;
  perform app.notify_mentions(p_body,'post:'||p_post);
  return jsonb_build_object('id',c.id);
end $$;

create or replace function api.follow_set(p_username text, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); t uuid;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('follow',30);
  select id into t from app.profiles where username=lower(p_username);
  if t is null or t=me then raise exception 'bad target' using errcode='22023'; end if;
  if p_on then
    insert into app.follows(follower,followee) values(me,t) on conflict do nothing;
    if found then perform app.notify(t,'follow',coalesce((select display_name from app.profiles where id=me),'?'),'u:'||(select username from app.profiles where id=me)); end if;
  else delete from app.follows where follower=me and followee=t; end if;
end $$;

-- Room access: public and announce are open to read; announce is staff-write; a private room belongs to its two members once accepted.
create or replace function app.room_ok(p_room text, p_write boolean) returns boolean language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); t app.dm_threads;
begin
  if p_room = 'public' then return true; end if;
  if p_room = 'announce' then return not p_write or app.is_role('owner') or app.is_role('admin') or app.is_role('moderator'); end if;
  select * into t from app.dm_threads where id = substr(p_room,4)::bigint;
  if not found or me not in (t.a,t.b) then return false; end if;
  return t.status = 'accepted' or not p_write;
end $$;

-- Sweep: public keeps the last N, private rooms drop seen messages after 24h and unseen after 7 days.
create or replace function app.chat_sweep() returns void language plpgsql security definer set search_path='' as $$
declare keep int := app.setting('chat_public_keep',500);
begin
  delete from app.chat_msgs where room='public' and id <= (select id from app.chat_msgs where room='public' order by id desc offset keep limit 1);
  delete from app.chat_msgs where room like 'dm:%' and ((seen_at is not null and seen_at < now()-make_interval(hours=>app.setting('dm_seen_hours',24)))
     or created_at < now()-make_interval(days=>app.setting('dm_unseen_days',7)));
end $$;

create or replace function api.chat_list(p_room text, p_after bigint default 0) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if not app.room_ok(p_room,false) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_room like 'dm:%' then update app.chat_msgs set seen_at=now() where room=p_room and seen_at is null and author is distinct from me; end if;
  perform app.chat_sweep();
  return jsonb_build_object('items',coalesce((select jsonb_agg(j order by (j->>'id')::bigint) from (
    select jsonb_build_object('id',m.id,'body',m.body,'at',m.created_at,'edited',m.edited_at is not null,'pinned',m.pinned,'bot',m.author is null,'mine',m.author=me,
      'reply_to',m.reply_to,'author',case when m.author is null then jsonb_build_object('username','luxa','name','LUXA') else app.display_of(m.author) end,
      'role',(select r.role from app.roles r where r.user_id=m.author and r.role in ('owner','admin','moderator') order by r.role limit 1)) j
    from app.chat_msgs m where m.room=p_room and m.id>p_after
      and (m.author is null or not exists (select 1 from app.chat_blocks b where b.blocker=me and b.blocked=m.author))
    order by m.id desc limit 100) q),'[]'::jsonb));
end $$;

create or replace function api.chat_send(p_room text, p_body text, p_reply bigint default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); m app.chat_msgs; last_at timestamptz; v_n int; slow int := app.setting('chat_slow_secs',3); t app.dm_threads; nm text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat',30);
  if not app.room_ok(p_room,true) then raise exception 'forbidden' using errcode='42501'; end if;
  p_body := btrim(coalesce(p_body,''));
  if char_length(p_body) not between 1 and 500 then raise exception 'bad body' using errcode='22023'; end if;
  if p_room='public' and not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then
    select max(created_at) into last_at from app.chat_msgs where room='public' and author=me;
    if last_at is not null and last_at > now()-make_interval(secs=>slow) then raise exception 'slow mode' using errcode='54000'; end if;
  end if;
  if p_reply is not null and not exists (select 1 from app.chat_msgs where id=p_reply and room=p_room) then raise exception 'bad reply' using errcode='22023'; end if;
  insert into app.chat_msgs(room,author,body,reply_to) values(p_room,me,p_body,p_reply) returning * into m;
  select coalesce(display_name,username) into nm from app.profiles where id=me;
  if p_room like 'dm:%' then
    select * into t from app.dm_threads where id=substr(p_room,4)::bigint;
    perform app.notify(case when t.a=me then t.b else t.a end,'dm',coalesce(nm,'?'),p_room);
  else perform app.notify_mentions(p_body,p_room); end if;
  -- language bot: Arabic in the English room gets one gentle reminder (at most one per minute), and the writer's counter goes up.
  if p_room='public' and p_body ~ '[\u0600-\u06FF]' then
    insert into app.chat_warnings(user_id,n) values(me,1) on conflict(user_id) do update set n=app.chat_warnings.n+1 returning app.chat_warnings.n into v_n;
    if not exists (select 1 from app.chat_msgs where room='public' and author is null and created_at>now()-interval '1 minute') then
      insert into app.chat_msgs(room,author,body) values('public',null,'Please try to speak English as much as you can.');
    end if;
    if v_n = app.setting('chat_warn_limit',1000) then
      insert into app.owner_alerts(kind,user_id,note) values('chat_language',me,'user passed the allowed number of Arabic messages');
    end if;
  end if;
  return jsonb_build_object('id',m.id);
end $$;

create or replace function api.chat_edit(p_id bigint, p_body text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat_edit',20);
  if char_length(btrim(coalesce(p_body,''))) not between 1 and 500 then raise exception 'bad body' using errcode='22023'; end if;
  update app.chat_msgs set body=btrim(p_body), edited_at=now() where id=p_id and author=me and created_at>now()-interval '15 minutes';
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
end $$;

create or replace function api.chat_delete(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat_del',30);
  delete from app.chat_msgs where id=p_id and (author=me or app.is_role('owner') or app.is_role('admin') or app.is_role('moderator'));
end $$;

create or replace function api.chat_pin(p_id bigint, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat_pin',20);
  update app.chat_msgs set pinned=p_on where id=p_id and room in ('public','announce');
end $$;

create or replace function api.chat_block(p_username text, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); t uuid;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat_block',20);
  select id into t from app.profiles where username=lower(p_username);
  if t is null or t=me then raise exception 'bad target' using errcode='22023'; end if;
  if p_on then insert into app.chat_blocks(blocker,blocked) values(me,t) on conflict do nothing;
  else delete from app.chat_blocks where blocker=me and blocked=t; end if;
end $$;

-- Private chats: a request, then the other person accepts or declines. A blocked sender cannot send a request.
create or replace function api.dm_request(p_username text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); t uuid; th app.dm_threads;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('dm_req',5);
  select id into t from app.profiles where username=lower(p_username);
  if t is null or t=me then raise exception 'bad target' using errcode='22023'; end if;
  if exists (select 1 from app.chat_blocks where blocker=t and blocked=me) then raise exception 'forbidden' using errcode='42501'; end if;
  select * into th from app.dm_threads where least(a,b)=least(me,t) and greatest(a,b)=greatest(me,t);
  if not found then insert into app.dm_threads(a,b) values(me,t) returning * into th;
    perform app.notify(t,'dm',coalesce((select display_name from app.profiles where id=me),'?'),'dm:'||th.id);
  end if;
  return jsonb_build_object('room','dm:'||th.id,'status',th.status);
end $$;

create or replace function api.dm_answer(p_room text, p_accept boolean) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('dm_ans',20);
  update app.dm_threads set status=case when p_accept then 'accepted' else 'declined' end where id=substr(p_room,4)::bigint and b=me and status='pending';
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
end $$;

create or replace function api.chat_rooms() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('rooms',coalesce((select jsonb_agg(jsonb_build_object('room','dm:'||t.id,'status',t.status,'incoming',t.b=me,
      'with',app.display_of(case when t.a=me then t.b else t.a end),
      'unread',(select count(*) from app.chat_msgs m where m.room='dm:'||t.id and m.seen_at is null and m.author is distinct from me)) order by t.id desc)
    from app.dm_threads t where me in (t.a,t.b) and t.status<>'declined'),'[]'::jsonb),
    'alerts',case when app.is_role('owner') or app.is_role('admin') then (select count(*) from app.owner_alerts where handled_at is null) else 0 end);
end $$;

-- Owner alerts (e.g. the language counter passing the limit).
create or replace function api.admin_alerts() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'kind',a.kind,'user',app.display_of(a.user_id),'note',a.note,'at',a.created_at,'handled',a.handled_at is not null) order by a.id desc)
    from (select * from app.owner_alerts order by id desc limit 50) a),'[]'::jsonb));
end $$;
create or replace function api.admin_alert_handle(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  update app.owner_alerts set handled_at=now() where id=p_id;
end $$;

-- Notification centre.
create or replace function api.notif_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('unread',(select count(*) from app.notifications where user_id=me and read_at is null),
    'muted',coalesce((select jsonb_agg(kind) from app.notif_prefs where user_id=me and muted),'[]'::jsonb),
    'items',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'body',n.body,'ref',n.ref,'at',n.created_at,'read',n.read_at is not null) order by n.id desc)
      from (select * from app.notifications where user_id=me order by id desc limit 50) n),'[]'::jsonb));
end $$;
create or replace function api.notif_unread() returns int language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  return (select count(*)::int from app.notifications where user_id=auth.uid() and read_at is null);
end $$;
create or replace function api.notif_read(p_id bigint default null) returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('notif_read',30);
  update app.notifications set read_at=now() where user_id=auth.uid() and read_at is null and (p_id is null or id=p_id);
end $$;
create or replace function api.notif_mute(p_kind text, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('notif_mute',20);
  if p_kind not in ('comment','reply','mention','follow','dm') then raise exception 'bad kind' using errcode='22023'; end if;
  insert into app.notif_prefs(user_id,kind,muted) values(auth.uid(),p_kind,p_on) on conflict(user_id,kind) do update set muted=excluded.muted;
end $$;

grant usage on schema api to anon, authenticated;
revoke all on function api.comment_add(bigint,text,bigint), api.follow_set(text,boolean), api.chat_list(text,bigint), api.chat_send(text,text,bigint), api.chat_edit(bigint,text),
  api.chat_delete(bigint), api.chat_pin(bigint,boolean), api.chat_block(text,boolean), api.dm_request(text), api.dm_answer(text,boolean), api.chat_rooms(),
  api.admin_alerts(), api.admin_alert_handle(bigint), api.notif_list(), api.notif_unread(), api.notif_read(bigint), api.notif_mute(text,boolean) from public, anon;
grant execute on function api.comment_add(bigint,text,bigint), api.follow_set(text,boolean), api.chat_list(text,bigint), api.chat_send(text,text,bigint), api.chat_edit(bigint,text),
  api.chat_delete(bigint), api.chat_pin(bigint,boolean), api.chat_block(text,boolean), api.dm_request(text), api.dm_answer(text,boolean), api.chat_rooms(),
  api.admin_alerts(), api.admin_alert_handle(bigint), api.notif_list(), api.notif_unread(), api.notif_read(bigint), api.notif_mute(text,boolean) to authenticated;
