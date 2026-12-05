-- 082: chat batch 2 — quick polls, a typing hint, and forwarding a message into another room the sender may write.
-- Every write stays behind a security definer function that first asks app.room_ok, and every table below is RLS-on
-- with no policy so only those functions reach them.
create table if not exists app.chat_polls(
  msg_id bigint primary key references app.chat_msgs(id) on delete cascade,
  question text not null check (char_length(question) between 1 and 200),
  options jsonb not null,
  created_at timestamptz not null default now());
create table if not exists app.chat_votes(
  msg_id bigint not null references app.chat_msgs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  choice int not null check (choice between 0 and 4),
  at timestamptz not null default now(),
  primary key (msg_id, user_id));
create table if not exists app.chat_typing(
  room text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (room, user_id));
alter table app.chat_polls enable row level security;
alter table app.chat_votes enable row level security;
alter table app.chat_typing enable row level security;
alter table app.chat_msgs add column if not exists fwd_name text;

-- A poll is a normal message whose body is the question, plus its options. The room sees it in the list, in search and
-- in the purge like any other message; the poll row dies with it.
create or replace function api.chat_poll(p_room text, p_question text, p_options jsonb)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_body text := btrim(coalesce(p_question,'')); v_opts jsonb; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat_poll',6);
  if not app.room_ok(p_room,true) then raise exception 'forbidden' using errcode='42501'; end if;
  if char_length(v_body) not between 1 and 200 then raise exception 'bad body' using errcode='22023'; end if;
  if jsonb_typeof(p_options) is distinct from 'array' or jsonb_array_length(p_options) not between 2 and 5 then
    raise exception 'bad options' using errcode='22023';
  end if;
  if exists (select 1 from jsonb_array_elements_text(p_options) o where char_length(btrim(o)) not between 1 and 60) then
    raise exception 'bad options' using errcode='22023';
  end if;
  select jsonb_agg(btrim(o) order by ord) into v_opts from jsonb_array_elements_text(p_options) with ordinality t(o,ord);
  insert into app.chat_msgs(room,author,body) values(p_room,me,v_body) returning id into v_id;
  insert into app.chat_polls(msg_id,question,options) values(v_id,v_body,v_opts);
  return jsonb_build_object('id',v_id);
end $fn$;

-- One vote per member per poll; a new vote replaces the old one.
create or replace function api.chat_vote(p_msg bigint, p_choice int)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_room text; pl app.chat_polls;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat_vote',60);
  select m.room into v_room from app.chat_msgs m where m.id = p_msg;
  if v_room is null then raise exception 'not found' using errcode='22023'; end if;
  if not app.room_ok(v_room,false) then raise exception 'forbidden' using errcode='42501'; end if;
  select * into pl from app.chat_polls where msg_id = p_msg;
  if not found then raise exception 'not a poll' using errcode='22023'; end if;
  if p_choice is null or p_choice < 0 or p_choice >= jsonb_array_length(pl.options) then
    raise exception 'bad choice' using errcode='22023';
  end if;
  insert into app.chat_votes(msg_id,user_id,choice) values(p_msg,me,p_choice)
    on conflict(msg_id,user_id) do update set choice=excluded.choice, at=now();
  return app.poll_state(p_msg, me);
end $fn$;

-- Tallies for one poll, as the reader sees them.
create or replace function app.poll_state(p_msg bigint, p_me uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare pl app.chat_polls;
begin
  select * into pl from app.chat_polls where msg_id = p_msg;
  if not found then return null; end if;
  return jsonb_build_object(
    'q', pl.question,
    'total', (select count(*) from app.chat_votes v where v.msg_id = p_msg),
    'mine', (select v.choice from app.chat_votes v where v.msg_id = p_msg and v.user_id = p_me),
    'opts', coalesce((select jsonb_agg(jsonb_build_object('t', o.txt, 'n',
      (select count(*) from app.chat_votes v where v.msg_id = p_msg and v.choice = o.ord - 1)) order by o.ord)
      from jsonb_array_elements_text(pl.options) with ordinality o(txt,ord)), '[]'::jsonb));
end $fn$;

-- The typing hint: my own heartbeat in a room, answered with who else typed in the last few seconds. Nobody's text is
-- stored, only that he is typing, and it expires on its own.
create or replace function api.chat_typing(p_room text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if not app.room_ok(p_room,false) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat_typing',90);
  delete from app.chat_typing where room = p_room and at < now() - interval '30 seconds';
  insert into app.chat_typing(room,user_id,at) values(p_room,me,now())
    on conflict(room,user_id) do update set at = now();
  return coalesce((select jsonb_agg(app.display_of(t.user_id) order by t.at) from app.chat_typing t
    where t.room = p_room and t.user_id <> me and t.at > now() - interval '7 seconds'
      and not exists (select 1 from app.chat_blocks b where b.blocker = me and b.blocked = t.user_id)), '[]'::jsonb);
end $fn$;

-- Forward: copies the text into a room the caller may write to, keeping the original writer's name as a label.
create or replace function api.chat_forward(p_id bigint, p_room text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); m app.chat_msgs; v_from text; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat',30);
  select * into m from app.chat_msgs where id = p_id;
  if not found then raise exception 'not found' using errcode='22023'; end if;
  if not app.room_ok(m.room,false) then raise exception 'forbidden' using errcode='42501'; end if;
  if not app.room_ok(p_room,true) then raise exception 'forbidden' using errcode='42501'; end if;
  v_from := coalesce(m.fwd_name,
    case when m.author is null then 'LUXA' else (select coalesce(display_name,username) from app.profiles where id = m.author) end);
  insert into app.chat_msgs(room,author,body,fwd_name) values(p_room,me,m.body,v_from) returning id into v_id;
  if p_room like 'dm:%' then
    perform app.notify(case when t.a=me then t.b else t.a end,'dm',
      coalesce((select coalesce(display_name,username) from app.profiles where id=me),'?'),p_room)
      from app.dm_threads t where t.id = substr(p_room,4)::bigint;
  end if;
  return jsonb_build_object('id',v_id);
end $fn$;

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
      'fwd',m.fwd_name,'poll',case when pl.msg_id is null then null else app.poll_state(m.id, me) end,
      'role',(select r.role from app.roles r where r.user_id=m.author and r.role in ('owner','admin','moderator') order by r.role limit 1)) j
    from app.chat_msgs m left join app.chat_polls pl on pl.msg_id = m.id
    where m.room=p_room and m.id>p_after
      and (m.author is null or not exists (select 1 from app.chat_blocks b where b.blocker=me and b.blocked=m.author))
    order by m.id desc limit 100) q),'[]'::jsonb));
end $function$;

revoke all on function api.chat_poll(text,text,jsonb), api.chat_vote(bigint,int), api.chat_typing(text), api.chat_forward(bigint,text) from public, anon;
grant execute on function api.chat_poll(text,text,jsonb), api.chat_vote(bigint,int), api.chat_typing(text), api.chat_forward(bigint,text) to authenticated;

notify pgrst, 'reload schema';
