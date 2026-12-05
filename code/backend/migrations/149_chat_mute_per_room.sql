-- 149: muting one conversation (phase 7, per-conversation mute). Before this, only a whole notification kind could be
-- muted, so silencing one chat meant silencing every chat. A muted room writes no notification at all, so the badge
-- stays quiet, while the messages still arrive when the member opens the room. A mute can carry an end time.
create table if not exists app.chat_mutes(
  user_id uuid not null references auth.users(id) on delete cascade,
  room text not null,
  until timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, room)
);
alter table app.chat_mutes enable row level security;
create index if not exists chat_mutes_user_idx on app.chat_mutes(user_id);

-- A mute that has run out is not a mute: the row stays until the member unmutes, and this reads it as gone.
create or replace function app.room_muted(p_user uuid, p_room text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from app.chat_mutes m
    where m.user_id = p_user and m.room = p_room and (m.until is null or m.until > now()));
$$;
revoke execute on function app.room_muted(uuid, text) from public, anon, authenticated;

-- app.notify rebuilt from its newest definition (104) plus the room check: a muted room never reaches the badge.
create or replace function app.notify(p_user uuid, p_kind text, p_body text, p_ref text default null) returns void language plpgsql security definer set search_path='' as $$
begin
  if p_user is null or p_user = auth.uid() then return; end if;
  if exists (select 1 from app.notif_prefs where user_id=p_user and kind=p_kind and muted) then return; end if;
  if p_ref is not null and app.room_muted(p_user, p_ref) then return; end if;
  insert into app.notifications(user_id,kind,body,ref,held)
    values(p_user,p_kind,left(p_body,200),p_ref,
      p_kind not in ('system','report') and app.quiet_now(p_user));
end $$;

create or replace function api.chat_mute(p_room text, p_on boolean, p_hours int default null) returns jsonb
language plpgsql volatile security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_until timestamptz;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if p_room is null or not app.room_ok(p_room, false) then raise exception 'bad room' using errcode='22023'; end if;
  perform app.rate_limit('chat_mute', 30);
  if coalesce(p_on, true) then
    v_until := case when p_hours is null then null else now() + make_interval(hours => greatest(1, least(p_hours, 720))) end;
    insert into app.chat_mutes(user_id, room, until) values(me, p_room, v_until)
      on conflict(user_id, room) do update set until = excluded.until, created_at = now();
  else
    delete from app.chat_mutes where user_id = me and room = p_room;
  end if;
  return jsonb_build_object('room', p_room, 'muted', coalesce(p_on, true), 'until', v_until);
end $fn$;

-- The muted rooms of the reader, so a room header and the private list can show it without guessing.
create or replace function api.chat_mutes() returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('room', m.room, 'until', m.until) order by m.room)
    from app.chat_mutes m where m.user_id = me and (m.until is null or m.until > now())), '[]'::jsonb);
end $fn$;

-- The private list carries the mute, rebuilt from its newest definition (136).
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
      'muted',app.room_muted(me,'dm:'||t.id),
      'unread',(select count(*) from app.chat_msgs m where m.room='dm:'||t.id and m.seen_at is null and m.author is distinct from me))
      order by exists(select 1 from app.chat_pins pn where pn.user_id=me and pn.room='dm:'||t.id) desc, t.id desc)
    from app.dm_threads t where me in (t.a,t.b) and t.status<>'declined'),'[]'::jsonb),
    'alerts',case when app.is_role('owner') or app.is_role('admin') then (select count(*) from app.owner_alerts where handled_at is null) else 0 end);
end $$;

revoke all on function api.chat_mute(text,boolean,int), api.chat_mutes() from public, anon;
grant execute on function api.chat_mute(text,boolean,int), api.chat_mutes() to authenticated;
revoke execute on function api.chat_rooms() from public, anon;
grant execute on function api.chat_rooms() to authenticated;
notify pgrst, 'reload schema';
