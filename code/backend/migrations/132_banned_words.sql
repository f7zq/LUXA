-- 132: banned words, managed from the panel. One list, one check, used by every place a member writes public text:
-- posts, comments, chat, and their edits. Matching ignores case, Arabic diacritics, tatweel and alef/yaa/taa-marbuta spelling variants,
-- and matches inside words on purpose (the owner chooses what goes on the list). Staff are not blocked. Words never reach the client.

create table if not exists app.blocked_words(
  id bigserial primary key,
  word text not null unique check (char_length(word) between 2 and 40),
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table app.blocked_words enable row level security;

create or replace function app.norm_text(p_text text) returns text language sql immutable set search_path='' as $$
  select translate(
    regexp_replace(lower(coalesce(p_text,'')), '[\u064B-\u065F\u0670\u0640]', '', 'g'),
    'أإآٱىةؤئ', 'ااااايهوي');
$$;
revoke all on function app.norm_text(text) from public, anon, authenticated;

create or replace function app.reject_banned(p_text text) returns void language plpgsql stable security definer set search_path='' as $$
begin
  if app.is_role('owner') or app.is_role('admin') or app.is_role('moderator') then return; end if;
  if exists (select 1 from app.blocked_words w where position(app.norm_text(w.word) in app.norm_text(p_text)) > 0) then
    raise exception 'word blocked' using errcode='22023';
  end if;
end $$;
revoke all on function app.reject_banned(text) from public, anon, authenticated;

create or replace function api.admin_words() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not app.is_role('owner') and not app.is_role('admin') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_words', 60);
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'word', word) order by word) from app.blocked_words), '[]'::jsonb);
end $$;

create or replace function api.admin_word_add(p_word text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v text := btrim(coalesce(p_word,''));
begin
  if not app.is_role('owner') and not app.is_role('admin') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_word_add', 30);
  if char_length(v) not between 2 and 40 then raise exception 'bad word' using errcode='22023'; end if;
  if (select count(*) from app.blocked_words) >= 500 then raise exception 'list full' using errcode='54000'; end if;
  insert into app.blocked_words(word, added_by) values (v, auth.uid()) on conflict (word) do nothing;
  return api.admin_words();
end $$;

create or replace function api.admin_word_remove(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not app.is_role('owner') and not app.is_role('admin') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_word_remove', 30);
  delete from app.blocked_words where id = p_id;
  return api.admin_words();
end $$;

grant execute on function api.admin_words() to authenticated;
grant execute on function api.admin_word_add(text) to authenticated;
grant execute on function api.admin_word_remove(bigint) to authenticated;
revoke all on function api.admin_words() from public, anon;
revoke all on function api.admin_word_add(text) from public, anon;
revoke all on function api.admin_word_remove(bigint) from public, anon;

-- The check goes into the existing writers, right after their rate limit.

CREATE OR REPLACE FUNCTION api.chat_edit(p_id bigint, p_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); v app.chat_msgs; staff boolean; nb text := btrim(coalesce(p_body,''));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat_edit',20); perform app.reject_banned(p_body);
  if char_length(nb) not between 1 and 500 then raise exception 'bad body' using errcode='22023'; end if;
  staff := app.is_role('owner') or app.is_role('admin') or app.is_role('moderator');
  select * into v from app.chat_msgs where id=p_id;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  if v.author is not distinct from me then
    if not staff and v.created_at <= now()-interval '15 minutes' then raise exception 'forbidden' using errcode='42501'; end if;
  elsif not staff then
    raise exception 'forbidden' using errcode='42501';
  else
    insert into app.mod_actions(actor,target_user,action,reason)
      values(me, v.author, 'content_edited', left('chat ' || v.room || ' #' || v.id || ' | before: ' || v.body || ' | after: ' || nb, 500));
  end if;
  update app.chat_msgs set body=nb, edited_at=now() where id=p_id;
end $function$;

CREATE OR REPLACE FUNCTION api.chat_send(p_room text, p_body text, p_reply bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); m app.chat_msgs; last_at timestamptz; v_n int; slow int := app.setting('chat_slow_secs',3); t app.dm_threads; nm text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat',30); perform app.reject_banned(p_body);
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
end $function$;

CREATE OR REPLACE FUNCTION api.comment_add(p_post bigint, p_body text, p_parent bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); v app.posts; c app.comments; pc app.comments; nm text; cap int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('comment',10); perform app.reject_banned(p_body);
  select * into v from app.posts where id=p_post and deleted_at is null;
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if v.comments_locked then raise exception 'comments locked' using errcode='42501'; end if;
  p_body := btrim(coalesce(p_body,''));
  if char_length(p_body) not between 1 and 500 then raise exception 'bad body' using errcode='22023'; end if;
  if app.is_new_member(me) then
    if app.has_link(p_body) then raise exception 'no links yet' using errcode='22023'; end if;
    cap := greatest(1, coalesce(nullif(app.setting_text('new_comment_cap','15'),'')::int, 15));
    if (select count(*) from app.comments where author=me and created_at>now()-interval '1 day') >= cap then
      raise exception 'daily comment limit' using errcode='54000';
    end if;
  end if;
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
end $function$;

CREATE OR REPLACE FUNCTION api.comment_edit(p_id bigint, p_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); c app.comments; staff boolean; nb text := btrim(coalesce(p_body,''));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('comment_edit',20); perform app.reject_banned(p_body);
  staff := app.is_role('owner') or app.is_role('admin') or app.is_role('moderator');
  select * into c from app.comments where id=p_id;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  if char_length(nb) not between 1 and 500 then raise exception 'bad body' using errcode='22023'; end if;
  if c.author = me then
    if not staff and c.created_at < now()-make_interval(mins=>app.setting('post_edit_minutes',15)) then raise exception 'edit window closed' using errcode='42501'; end if;
  elsif not staff then
    raise exception 'forbidden' using errcode='42501';
  else
    insert into app.mod_actions(actor,target_user,action,reason)
      values(me, c.author, 'content_edited', left('comment #' || c.id || ' | before: ' || c.body || ' | after: ' || nb, 500));
  end if;
  update app.comments set body=nb, edited_at=now() where id=p_id;
end $function$;

CREATE OR REPLACE FUNCTION api.post_create(p_body text, p_poll text[] DEFAULT NULL::text[], p_hours integer DEFAULT NULL::integer, p_repost_of bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); v app.posts; n int; cap int := app.setting('posts_per_day',20); o app.posts; v_new boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post',5); perform app.reject_banned(p_body);
  p_body := btrim(coalesce(p_body,''));
  if char_length(p_body) not between 1 and 1000 then raise exception 'bad body' using errcode='22023'; end if;
  if not exists(select 1 from app.rules_accept where user_id = me) then raise exception 'rules first' using errcode='22023'; end if;
  v_new := app.is_new_member(me);
  if v_new and app.has_link(p_body) then raise exception 'no links yet' using errcode='22023'; end if;
  select count(*) into n from app.posts where author=me and created_at>now()-interval '1 day';
  if n>=cap then raise exception 'daily post limit' using errcode='54000'; end if;
  if p_repost_of is not null then
    select * into o from app.posts where id=p_repost_of and deleted_at is null;
    if o.id is null then raise exception 'unknown post' using errcode='22023'; end if;
    if o.repost_of is not null then raise exception 'a repost cannot be reposted' using errcode='22023'; end if;
    if p_poll is not null then raise exception 'no poll in a repost' using errcode='22023'; end if;
  end if;
  insert into app.posts(author,body,repost_of,review_state) values(me,p_body,p_repost_of,case when v_new then 'pending' else 'ok' end) returning * into v;
  if p_poll is not null then
    if array_length(p_poll,1) not between 2 and 4 then raise exception 'bad poll' using errcode='22023'; end if;
    insert into app.polls(post_id,options,closes_at) values(v.id,p_poll,case when p_hours is null then null else now()+make_interval(hours=>least(greatest(p_hours,1),168)) end);
  end if;
  return app.post_json(v,me);
end $function$;

CREATE OR REPLACE FUNCTION api.post_edit(p_id bigint, p_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); v app.posts; staff boolean; nb text := btrim(coalesce(p_body,''));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_edit',10); perform app.reject_banned(p_body);
  staff := app.is_role('owner') or app.is_role('admin') or app.is_role('moderator');
  select * into v from app.posts where id=p_id and deleted_at is null;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  if char_length(nb) not between 1 and 1000 then raise exception 'bad body' using errcode='22023'; end if;
  if v.author = me then
    if not staff and v.created_at < now()-make_interval(mins=>app.setting('post_edit_minutes',15)) then raise exception 'edit window closed' using errcode='42501'; end if;
  elsif not staff then
    raise exception 'forbidden' using errcode='42501';
  else
    insert into app.mod_actions(actor,target_user,action,reason)
      values(me, v.author, 'content_edited', left('post #' || v.id || ' | before: ' || v.body || ' | after: ' || nb, 500));
  end if;
  update app.posts set body=nb, edited_at=now() where id=p_id;
end $function$;
