-- 151: conservative spam detection (phase 5/8). It never deletes anything: a post that looks like spam goes to the same
-- human review queue a new member's first post goes to, with the reason written next to it, and a moderator decides.
-- Two signals only, both narrow: the same words posted again and again in a short time, and links that come with a
-- way to reach the writer off the platform.
alter table app.posts add column if not exists review_note text;

-- The links in a piece of text, as written (scheme or www), one per element.
create or replace function app.text_links(p_text text) returns text[] language sql immutable set search_path='' as $$
  select coalesce(array(select lower(m[1]) from regexp_matches(coalesce(p_text,''), '(https?://[^\s<>"]+|www\.[^\s<>"]+)', 'g') m), '{}'::text[]);
$$;
revoke execute on function app.text_links(text) from public, anon, authenticated;

-- Returns the reason a post deserves a human look, or null. It reads the posts already there, so it is called before the
-- new row is written.
create or replace function app.spam_signal(p_author uuid, p_body text) returns text language plpgsql stable security definer set search_path='' as $$
declare v_norm text; v_links text[]; v_prior int; v_same_link int;
begin
  if p_author is null or p_body is null then return null; end if;
  v_norm := lower(btrim(regexp_replace(p_body, '\s+', ' ', 'g')));
  -- 1) the same words three times inside one hour (this post would be the third)
  select count(*) into v_prior from app.posts p
    where p.author = p_author and p.deleted_at is null and p.created_at > now() - interval '1 hour'
      and lower(btrim(regexp_replace(p.body, '\s+', ' ', 'g'))) = v_norm;
  if v_prior >= 2 then return 'repeat'; end if;
  -- 2) links: two or more in one post, or a link next to a way to reach the writer elsewhere
  v_links := app.text_links(p_body);
  if array_length(v_links, 1) >= 2 then return 'links'; end if;
  if array_length(v_links, 1) = 1
     and p_body ~* '(wa\.me|whatsapp|واتساب|t\.me|telegram|تيليجرام|@[a-z0-9_]{3,}|[0-9]{9,})' then
    return 'links';
  end if;
  -- 3) the same link posted three times in a day
  if array_length(v_links, 1) >= 1 then
    select count(*) into v_same_link from app.posts p
      where p.author = p_author and p.deleted_at is null and p.created_at > now() - interval '1 day'
        and app.text_links(p.body) && v_links;
    if v_same_link >= 2 then return 'links'; end if;
  end if;
  return null;
end $$;
revoke execute on function app.spam_signal(uuid, text) from public, anon, authenticated;

-- api.post_create rebuilt from its newest definition (144) with the check: a flagged post waits for a human instead of
-- going live, exactly like a new member's first post, and the team is told why.
create or replace function api.post_create(p_body text, p_poll text[] default null, p_hours int default null, p_repost_of bigint default null, p_scheduled_for timestamptz default null)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; n int; cap int := app.setting('posts_per_day',20); o app.posts; v_new boolean; v_signal text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post',5);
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
  if p_scheduled_for is not null then
    if p_repost_of is not null then raise exception 'a repost cannot be scheduled' using errcode='22023'; end if;
    if p_scheduled_for < now() + interval '5 minutes' or p_scheduled_for > now() + interval '30 days'
      then raise exception 'bad schedule time' using errcode='22023'; end if;
  end if;
  v_signal := app.spam_signal(me, p_body);
  insert into app.posts(author,body,repost_of,scheduled_for,review_state) values(me,p_body,p_repost_of,p_scheduled_for,case when v_new then 'pending' else 'ok' end) returning * into v;
  if v_signal is not null and v.review_state = 'ok' then
    update app.posts set review_state='pending', review_note=v_signal where id=v.id;
    select * into v from app.posts where id=v.id;
    insert into app.owner_alerts(kind,user_id,note) values('spam_flag', me, 'post ' || v.id || ': ' || v_signal);
  end if;
  if p_poll is not null then
    if array_length(p_poll,1) not between 2 and 4 then raise exception 'bad poll' using errcode='22023'; end if;
    insert into app.polls(post_id,options,closes_at) values(v.id,p_poll,case when p_hours is null then null else now()+make_interval(hours=>least(greatest(p_hours,1),168)) end);
  end if;
  return app.post_json(v,me);
end $$;

-- The review queue says why the post is there, rebuilt from its newest definition (128).
create or replace function api.admin_review_posts() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_review_posts', 120);
  return jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'author',app.display_of(q.author),'body',q.body,'at',q.created_at,'note',q.review_note) order by q.created_at) from (
    select * from app.posts where review_state='pending' and deleted_at is null order by created_at limit 50) q), '[]'::jsonb));
end $$;

revoke all on function api.post_create(text,text[],int,bigint,timestamptz), api.admin_review_posts() from public, anon;
grant execute on function api.post_create(text,text[],int,bigint,timestamptz), api.admin_review_posts() to authenticated;
notify pgrst, 'reload schema';
