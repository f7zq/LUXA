-- 059: the age policy says a kids account has chat and public posting closed (plan line 137, owner decision 48318202),
-- and the site's own legal page and signup note promise it in so many words. Nothing on the server enforced it: the
-- feed, the comments, the reactions, the polls and every chat write accepted a kids account like any other.
--
-- The guard lives in app.rate_limit because every one of those writes already passes through it, so one list covers them
-- all and a future writer that forgets to call it is a test failure (t051 walks the list). Deleting your own content,
-- reporting abuse and blocking someone stay open: a kids account must still be able to clean up and to ask for help.
create or replace function app.kids_public_voice_scopes() returns text[] language sql immutable as $$
  select array['post','post_edit','comment','react','vote','follow','chat','chat_edit','dm_req','dm_ans']::text[]
$$;

create or replace function app.rate_limit(p_scope text, p_max int) returns void language plpgsql security definer set search_path='' as $$
declare c int; v_kids boolean;
begin
  perform app.require_active();
  if auth.uid() is not null and p_scope = any(app.kids_public_voice_scopes()) then
    select coalesce(p.kids_mode,false) into v_kids from app.profiles p where p.id=auth.uid();
    if coalesce(v_kids,false) then
      raise exception 'kids mode: public posting and chat are closed' using errcode='42501';
    end if;
  end if;
  insert into app.login_attempts(key_hash,window_start,n) values(p_scope||':'||md5(auth.uid()::text),date_trunc('minute',now()),1)
    on conflict(key_hash,window_start) do update set n=app.login_attempts.n+1 returning n into c;
  if c>p_max then raise exception 'too many requests' using errcode='54000'; end if;
end $$;

-- The chat list answers empty for a kids account instead of showing rooms it cannot write in.
create or replace function api.chat_rooms() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if coalesce((select p.kids_mode from app.profiles p where p.id=me),false) then
    return jsonb_build_object('rooms','[]'::jsonb,'alerts',case when app.is_role('owner') or app.is_role('admin') then (select count(*) from app.owner_alerts where handled_at is null) else 0 end,'kids',true);
  end if;
  return jsonb_build_object('rooms',coalesce((select jsonb_agg(jsonb_build_object('room','dm:'||t.id,'status',t.status,'incoming',t.b=me,
      'with',app.display_of(case when t.a=me then t.b else t.a end),
      'unread',(select count(*) from app.chat_msgs m where m.room='dm:'||t.id and m.seen_at is null and m.author is distinct from me)) order by t.id desc)
    from app.dm_threads t where me in (t.a,t.b) and t.status<>'declined'),'[]'::jsonb),
    'alerts',case when app.is_role('owner') or app.is_role('admin') then (select count(*) from app.owner_alerts where handled_at is null) else 0 end);
end $$;

revoke execute on function app.kids_public_voice_scopes() from public, anon, authenticated;
revoke execute on function app.rate_limit(text,int) from public, anon, authenticated;
revoke execute on function api.chat_rooms() from public, anon;
grant execute on function api.chat_rooms() to authenticated;
