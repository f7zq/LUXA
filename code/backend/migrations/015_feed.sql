-- 015_feed.sql — phase 6 feed core: text posts, nested comments, emoji reactions, polls, follows, pin, lock comments.
-- Text only. Every write goes through app.rate_limit (which also refuses banned or suspended accounts).
-- Deleting a post deletes its comments, reactions and poll with it (on delete cascade). Idempotent.

create table if not exists app.posts(
  id bigserial primary key,
  author uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  pinned boolean not null default false,
  comments_locked boolean not null default false,
  scheduled_for timestamptz,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
create index if not exists posts_feed_idx on app.posts(created_at desc) where deleted_at is null;
create index if not exists posts_author_idx on app.posts(author, created_at desc);

create table if not exists app.comments(
  id bigserial primary key,
  post_id bigint not null references app.posts(id) on delete cascade,
  parent_id bigint references app.comments(id) on delete cascade,
  author uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on app.comments(post_id, created_at);

create table if not exists app.reactions(
  post_id bigint not null references app.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('like','love','laugh','wow','clap')),
  primary key (post_id, user_id)
);

create table if not exists app.polls(
  post_id bigint primary key references app.posts(id) on delete cascade,
  options text[] not null check (array_length(options,1) between 2 and 4),
  closes_at timestamptz
);
create table if not exists app.poll_votes(
  post_id bigint not null references app.polls(post_id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  choice int not null check (choice between 0 and 3),
  primary key (post_id, user_id)
);

create table if not exists app.follows(
  follower uuid not null references auth.users(id) on delete cascade,
  followee uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);

alter table app.posts enable row level security;
alter table app.comments enable row level security;
alter table app.reactions enable row level security;
alter table app.polls enable row level security;
alter table app.poll_votes enable row level security;
alter table app.follows enable row level security;

insert into app.settings(key,value) values ('feed_keep_days',30),('post_edit_minutes',15),('posts_per_day',20) on conflict do nothing;

create or replace function app.display_of(p_user uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('username',p.username,'name',coalesce(p.display_name,p.username))
  from app.profiles p where p.id=p_user
$$;

-- Post card JSON with counts and my own reaction/vote.
create or replace function app.post_json(p app.posts, p_me uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb; pl app.polls;
begin
  select * into pl from app.polls where post_id=p.id;
  r := jsonb_build_object(
    'id',p.id,'body',p.body,'pinned',p.pinned,'locked',p.comments_locked,'at',p.created_at,'edited',p.edited_at is not null,
    'author',app.display_of(p.author),'mine',p.author=p_me,
    'comments',(select count(*) from app.comments c where c.post_id=p.id),
    'reactions',coalesce((select jsonb_object_agg(k,n) from (select kind k,count(*) n from app.reactions where post_id=p.id group by kind) x),'{}'::jsonb),
    'my_reaction',(select kind from app.reactions where post_id=p.id and user_id=p_me));
  if pl.post_id is not null then
    r := r || jsonb_build_object('poll',jsonb_build_object('options',to_jsonb(pl.options),
      'votes',coalesce((select jsonb_object_agg(choice::text,n) from (select choice,count(*) n from app.poll_votes where post_id=p.id group by choice) y),'{}'::jsonb),
      'my_vote',(select choice from app.poll_votes where post_id=p.id and user_id=p_me),
      'closed',coalesce(pl.closes_at<now(),false)));
  end if;
  return r;
end $$;

create or replace function api.feed_list(p_before bigint default null, p_following boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(app.post_json(x,me) order by x.pinned desc, x.created_at desc) from (
    select * from app.posts q
    where q.deleted_at is null and (q.scheduled_for is null or q.scheduled_for<=now())
      and (p_before is null or q.id<p_before)
      and (not p_following or q.author in (select followee from app.follows where follower=me) or q.author=me)
    order by q.pinned desc, q.created_at desc limit 20) x),'[]'::jsonb));
end $$;

create or replace function api.post_create(p_body text, p_poll text[] default null, p_hours int default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; n int; cap int := app.setting('posts_per_day',20);
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post',5);
  p_body := btrim(coalesce(p_body,''));
  if char_length(p_body) not between 1 and 1000 then raise exception 'bad body' using errcode='22023'; end if;
  select count(*) into n from app.posts where author=me and created_at>now()-interval '1 day';
  if n>=cap then raise exception 'daily post limit' using errcode='54000'; end if;
  insert into app.posts(author,body) values(me,p_body) returning * into v;
  if p_poll is not null then
    if array_length(p_poll,1) not between 2 and 4 then raise exception 'bad poll' using errcode='22023'; end if;
    insert into app.polls(post_id,options,closes_at) values(v.id,p_poll,case when p_hours is null then null else now()+make_interval(hours=>least(greatest(p_hours,1),168)) end);
  end if;
  return app.post_json(v,me);
end $$;

-- Author edits inside the owner's time window; staff can always delete.
create or replace function api.post_edit(p_id bigint, p_body text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_edit',10);
  select * into v from app.posts where id=p_id and deleted_at is null;
  if not found or v.author<>me then raise exception 'forbidden' using errcode='42501'; end if;
  if v.created_at < now()-make_interval(mins=>app.setting('post_edit_minutes',15)) then raise exception 'edit window closed' using errcode='42501'; end if;
  if char_length(btrim(coalesce(p_body,''))) not between 1 and 1000 then raise exception 'bad body' using errcode='22023'; end if;
  update app.posts set body=btrim(p_body), edited_at=now() where id=p_id;
end $$;

-- Real delete: comments, reactions and the poll go with the post.
create or replace function api.post_delete(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_del',10);
  select * into v from app.posts where id=p_id;
  if not found then return; end if;
  if v.author<>me and not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  delete from app.posts where id=p_id;
end $$;

create or replace function api.post_pin(p_id bigint, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_pin',20);
  update app.posts set pinned=p_on where id=p_id;
end $$;

create or replace function api.post_lock_comments(p_id bigint, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_lock',20);
  update app.posts set comments_locked=p_on where id=p_id and (author=me or app.is_role('owner') or app.is_role('admin') or app.is_role('moderator'));
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
end $$;

create or replace function api.comments_list(p_post bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'parent',c.parent_id,'body',c.body,'at',c.created_at,'author',app.display_of(c.author),'mine',c.author=me) order by c.created_at)
    from (select * from app.comments where post_id=p_post order by created_at limit 200) c),'[]'::jsonb));
end $$;

create or replace function api.comment_add(p_post bigint, p_body text, p_parent bigint default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; c app.comments; pc app.comments;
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
    if pc.parent_id is not null then p_parent := pc.parent_id; end if; -- replies nest one level
  end if;
  insert into app.comments(post_id,parent_id,author,body) values(p_post,p_parent,me,p_body) returning * into c;
  return jsonb_build_object('id',c.id);
end $$;

create or replace function api.comment_delete(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); c app.comments;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('comment_del',20);
  select * into c from app.comments where id=p_id;
  if not found then return; end if;
  if c.author<>me and not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  delete from app.comments where id=p_id;
end $$;

-- Same kind again removes the reaction; another kind replaces it.
create or replace function api.react(p_post bigint, p_kind text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); cur text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('react',30);
  if not exists (select 1 from app.posts where id=p_post and deleted_at is null) then raise exception 'not found' using errcode='P0002'; end if;
  select kind into cur from app.reactions where post_id=p_post and user_id=me;
  if cur = p_kind then delete from app.reactions where post_id=p_post and user_id=me;
  else insert into app.reactions(post_id,user_id,kind) values(p_post,me,p_kind) on conflict(post_id,user_id) do update set kind=excluded.kind; end if;
  return app.post_json((select p from app.posts p where id=p_post),me);
end $$;

create or replace function api.poll_vote(p_post bigint, p_choice int) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); pl app.polls;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('vote',20);
  select * into pl from app.polls where post_id=p_post;
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if pl.closes_at is not null and pl.closes_at<now() then raise exception 'poll closed' using errcode='42501'; end if;
  if p_choice<0 or p_choice>=array_length(pl.options,1) then raise exception 'bad choice' using errcode='22023'; end if;
  insert into app.poll_votes(post_id,user_id,choice) values(p_post,me,p_choice) on conflict(post_id,user_id) do nothing;
  return app.post_json((select p from app.posts p where id=p_post),me);
end $$;

create or replace function api.follow_set(p_username text, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); t uuid;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('follow',30);
  select id into t from app.profiles where username=lower(p_username);
  if t is null or t=me then raise exception 'bad target' using errcode='22023'; end if;
  if p_on then insert into app.follows(follower,followee) values(me,t) on conflict do nothing;
  else delete from app.follows where follower=me and followee=t; end if;
end $$;

create or replace function api.follow_counts(p_username text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); t uuid;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select id into t from app.profiles where username=lower(p_username);
  if t is null then return jsonb_build_object('found',false); end if;
  return jsonb_build_object('found',true,'followers',(select count(*) from app.follows where followee=t),
    'following',(select count(*) from app.follows where follower=t),
    'i_follow',exists(select 1 from app.follows where follower=me and followee=t));
end $$;

-- Owner-timed cleanup of old posts (default 30 days); pinned posts stay. Called by the owner panel and the weekly heartbeat.
create or replace function api.feed_sweep() returns int language plpgsql security definer set search_path='' as $$
declare n int;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  delete from app.posts where not pinned and created_at < now()-make_interval(days=>app.setting('feed_keep_days',30));
  get diagnostics n = row_count; return n;
end $$;

-- Reports from the feed land in the existing inbox (012); a deleted post removes its own reports' target text only.
create or replace function api.report_post(p_post bigint, p_reason text, p_note text default null) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('report',5);
  select * into v from app.posts where id=p_post and deleted_at is null;
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  insert into app.reports(reporter,target_kind,target_id,target_user,reason,note) values(me,'post',p_post::text,v.author,p_reason,left(p_note,500));
end $$;

grant usage on schema api to anon, authenticated;
revoke all on function api.feed_list(bigint,boolean), api.post_create(text,text[],int), api.post_edit(bigint,text), api.post_delete(bigint), api.post_pin(bigint,boolean),
  api.post_lock_comments(bigint,boolean), api.comments_list(bigint), api.comment_add(bigint,text,bigint), api.comment_delete(bigint), api.react(bigint,text),
  api.poll_vote(bigint,int), api.follow_set(text,boolean), api.follow_counts(text), api.feed_sweep(), api.report_post(bigint,text,text) from public, anon;
grant execute on function api.feed_list(bigint,boolean), api.post_create(text,text[],int), api.post_edit(bigint,text), api.post_delete(bigint), api.post_pin(bigint,boolean),
  api.post_lock_comments(bigint,boolean), api.comments_list(bigint), api.comment_add(bigint,text,bigint), api.comment_delete(bigint), api.react(bigint,text),
  api.poll_vote(bigint,int), api.follow_set(text,boolean), api.follow_counts(text), api.feed_sweep(), api.report_post(bigint,text,text) to authenticated;
