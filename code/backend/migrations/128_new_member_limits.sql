-- 128: publishing limits for a new member, and the rules they accept before their first post.
-- The plan asks for four things the build did not have: accepting the rules before the first post, a first post that waits
-- for a human, no links while the account is new, and a daily comment cap while the account is new. The server owns all
-- four; the page only shows what the server says. Nothing here hides an existing post: the columns default to 'ok'.

create table if not exists app.rules_accept(
  user_id uuid primary key references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
alter table app.rules_accept enable row level security;

alter table app.posts add column if not exists review_state text not null default 'ok';
alter table app.posts drop constraint if exists posts_review_state_check;
alter table app.posts add constraint posts_review_state_check check (review_state in ('ok','pending','rejected'));
alter table app.posts add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
alter table app.posts add column if not exists reviewed_at timestamptz;

insert into app.settings_text(key, value) values ('new_days', '7'), ('new_comment_cap', '15')
on conflict (key) do nothing;

-- "New" is the account's age, not its activity: a week. The number lives in the settings table so the owner can move it.
create or replace function app.is_new_member(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((
    select p.created_at > now() - make_interval(days => greatest(0, coalesce(nullif(app.setting_text('new_days','7'),'')::int, 7)))
    from app.profiles p where p.id = p_user), false);
$$;
revoke all on function app.is_new_member(uuid) from public, anon, authenticated;

-- A link is a link: a scheme, a www, or a name that ends in a common ending. Written as one place so the post and the
-- comment cannot disagree about what counts.
create or replace function app.has_link(p_text text) returns boolean language sql immutable set search_path='' as $$
  select coalesce(p_text ~* '(https?://|www\.|[a-z0-9-]+\.(com|net|org|io|me|ly|co|tv|info|link|site|xyz|app|dev|online)([^a-z0-9]|$))', false);
$$;
revoke all on function app.has_link(text) from public, anon, authenticated;

create or replace function api.rules_state() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('needs', true, 'new', false); end if;
  return jsonb_build_object(
    'needs', not exists(select 1 from app.rules_accept where user_id = me),
    'new', app.is_new_member(me),
    'comment_cap', coalesce(nullif(app.setting_text('new_comment_cap','15'),'')::int, 15),
    'comments_today', (select count(*) from app.comments where author = me and created_at > now() - interval '1 day'));
end $$;
revoke all on function api.rules_state() from public, anon;
grant execute on function api.rules_state() to authenticated;

create or replace function api.rules_accept() returns void language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  insert into app.rules_accept(user_id) values (me) on conflict (user_id) do nothing;
end $$;
revoke all on function api.rules_accept() from public, anon;
grant execute on function api.rules_accept() to authenticated;

-- The post the new member writes carries its state with it, so the page can say "waiting for review" instead of guessing.
create or replace function app.post_json(p app.posts, p_me uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb; pl app.polls; o app.posts;
begin
  select * into pl from app.polls where post_id=p.id;
  r := jsonb_build_object(
    'id',p.id,'body',p.body,'pinned',p.pinned,'locked',p.comments_locked,'at',p.created_at,'edited',p.edited_at is not null,
    'author',app.display_of(p.author),'mine',p.author=p_me,'pending',p.review_state='pending',
    'comments',(select count(*) from app.comments c where c.post_id=p.id),
    'reactions',coalesce((select jsonb_object_agg(k,n) from (select kind k,count(*) n from app.reactions where post_id=p.id group by kind) x),'{}'::jsonb),
    'my_reaction',(select kind from app.reactions where post_id=p.id and user_id=p_me),
    'thanks',(select count(*) from app.post_thanks t where t.post_id=p.id),
    'thanks_mine',exists(select 1 from app.post_thanks t where t.post_id=p.id and t.user_id=p_me),
    'best_comment',(select c.id from app.comments c where c.post_id=p.id and c.best limit 1));
  if p.repost_of is not null then
    select * into o from app.posts where id=p.repost_of;
    if o.id is not null then
      r := r || jsonb_build_object('repost', jsonb_build_object('id',o.id,'author',app.display_of(o.author),
        'excerpt',left(o.body,160),'gone',o.deleted_at is not null));
    end if;
  end if;
  if pl.post_id is not null then
    r := r || jsonb_build_object('poll',jsonb_build_object('options',to_jsonb(pl.options),
      'votes',coalesce((select jsonb_object_agg(choice::text,n) from (select choice,count(*) n from app.poll_votes where post_id=p.id group by choice) y),'{}'::jsonb),
      'my_vote',(select choice from app.poll_votes where post_id=p.id and user_id=p_me),
      'closed',coalesce(pl.closes_at<now(),false)));
  end if;
  return r;
end $$;

create or replace function api.post_create(p_body text, p_poll text[] default null, p_hours int default null, p_repost_of bigint default null)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; n int; cap int := app.setting('posts_per_day',20); o app.posts; v_new boolean;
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
  insert into app.posts(author,body,repost_of,review_state) values(me,p_body,p_repost_of,case when v_new then 'pending' else 'ok' end) returning * into v;
  if p_poll is not null then
    if array_length(p_poll,1) not between 2 and 4 then raise exception 'bad poll' using errcode='22023'; end if;
    insert into app.polls(post_id,options,closes_at) values(v.id,p_poll,case when p_hours is null then null else now()+make_interval(hours=>least(greatest(p_hours,1),168)) end);
  end if;
  return app.post_json(v,me);
end $$;

create or replace function api.comment_add(p_post bigint, p_body text, p_parent bigint default null)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; c app.comments; pc app.comments; nm text; cap int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('comment',10);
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
end $$;

-- A post waiting for review is visible to its own author and to nobody else until a human clears it.
create or replace function api.feed_list(p_before bigint default null, p_following boolean default false, p_tag text default null)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if p_tag is not null and p_tag !~ '^[[:alnum:]_]{1,30}$' then raise exception 'bad tag' using errcode='22023'; end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(app.post_json(x,me) order by x.pinned desc, x.created_at desc) from (
    select * from app.posts q
    where q.deleted_at is null and (q.scheduled_for is null or q.scheduled_for<=now())
      and (q.review_state <> 'pending' or q.author = me)
      and (p_before is null or q.id<p_before)
      and (p_tag is null or q.body ~* ('(^|[^[:alnum:]_])#'||p_tag||'($|[^[:alnum:]_])'))
      and (not p_following or q.author in (select followee from app.follows where follower=me) or q.author=me)
      and not exists (select 1 from app.user_standing us where us.user_id=q.author and us.banned_at is not null)
    order by q.pinned desc, q.created_at desc limit 20) x),'[]'::jsonb));
end $$;

create or replace function api.admin_review_posts() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_review_posts', 120);
  return jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'author',app.display_of(q.author),'body',q.body,'at',q.created_at) order by q.created_at) from (
    select * from app.posts where review_state='pending' and deleted_at is null order by created_at limit 50) q), '[]'::jsonb));
end $$;
revoke all on function api.admin_review_posts() from public, anon;
grant execute on function api.admin_review_posts() to authenticated;

create or replace function api.admin_review_post(p_id bigint, p_ok boolean) returns void language plpgsql volatile security definer set search_path='' as $$
declare v_author uuid;
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_review_post', 120);
  update app.posts set review_state = case when p_ok then 'ok' else 'rejected' end,
    reviewed_by = auth.uid(), reviewed_at = now(),
    deleted_at = case when p_ok then null else now() end
  where id = p_id and review_state = 'pending'
  returning author into v_author;
  if v_author is null then raise exception 'not pending' using errcode='22023'; end if;
  perform app.notify(v_author, 'system', case when p_ok then 'منشورك الأول اتنشر.' else 'منشورك الأول اترفض. راجع قواعد المجتمع.' end, 'post:'||p_id);
  perform app.log_admin('post_review', p_id::text, case when p_ok then 'ok' else 'rejected' end);
end $$;
revoke all on function api.admin_review_post(bigint, boolean) from public, anon;
grant execute on function api.admin_review_post(bigint, boolean) to authenticated;
