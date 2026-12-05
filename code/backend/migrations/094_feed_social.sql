-- 094: phase 6, the feed's social layer. Mentions that actually notify, a repost that carries the original, a thanks
-- button, a best answer on a post, and a status line the member writes for their own profile.
alter table app.posts add column if not exists repost_of bigint references app.posts(id) on delete cascade;
alter table app.comments add column if not exists best boolean not null default false;
alter table app.profiles add column if not exists status_line text check (status_line is null or char_length(status_line) between 1 and 100);
create table if not exists app.post_thanks(
  post_id bigint not null references app.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table app.post_thanks enable row level security;
create index if not exists post_thanks_user on app.post_thanks(user_id, created_at desc);

-- ---------- mentions ----------
-- @name inside a post or a comment notifies that member, once per post or comment, and never the writer themselves.
create or replace function app.notify_body_mentions(p_body text, p_author uuid, p_ref text) returns void
language plpgsql security definer set search_path='' as $$
declare h text;
begin
  if p_body is null then return; end if;
  for h in select distinct lower(m[1]) from regexp_matches(p_body, '@([a-z][a-z0-9_]{2,19})', 'gi') as m loop
    perform app.notify(p.id, 'mention', left(coalesce((select coalesce(display_name,username) from app.profiles where id=p_author),'?'),40)||' ذكرك', p_ref)
      from app.profiles p where lower(p.username)=h and p.id <> p_author and coalesce(p.completed,false);
  end loop;
end $$;

create or replace function app.post_mentions() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then perform app.notify_body_mentions(new.body, new.author, 'post:'||new.id); end if;
  return null;
end $$;
drop trigger if exists post_mentions_t on app.posts;
create trigger post_mentions_t after insert on app.posts for each row execute function app.post_mentions();

create or replace function app.comment_mentions() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then perform app.notify_body_mentions(new.body, new.author, 'post:'||new.post_id); end if;
  return null;
end $$;
drop trigger if exists comment_mentions_t on app.comments;
create trigger comment_mentions_t after insert on app.comments for each row execute function app.comment_mentions();

-- ---------- one post, as the feed shows it ----------
create or replace function app.post_json(p app.posts, p_me uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb; pl app.polls; o app.posts;
begin
  select * into pl from app.polls where post_id=p.id;
  r := jsonb_build_object(
    'id',p.id,'body',p.body,'pinned',p.pinned,'locked',p.comments_locked,'at',p.created_at,'edited',p.edited_at is not null,
    'author',app.display_of(p.author),'mine',p.author=p_me,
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

-- ---------- writing ----------
-- a repost is a post of its own with one line of comment, pointing at the original.
create or replace function api.post_create(p_body text, p_poll text[] default null, p_hours int default null, p_repost_of bigint default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; n int; cap int := app.setting('posts_per_day',20); o app.posts;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post',5);
  p_body := btrim(coalesce(p_body,''));
  if char_length(p_body) not between 1 and 1000 then raise exception 'bad body' using errcode='22023'; end if;
  select count(*) into n from app.posts where author=me and created_at>now()-interval '1 day';
  if n>=cap then raise exception 'daily post limit' using errcode='54000'; end if;
  if p_repost_of is not null then
    select * into o from app.posts where id=p_repost_of and deleted_at is null;
    if o.id is null then raise exception 'unknown post' using errcode='22023'; end if;
    if o.repost_of is not null then raise exception 'a repost cannot be reposted' using errcode='22023'; end if;
    if p_poll is not null then raise exception 'no poll in a repost' using errcode='22023'; end if;
  end if;
  insert into app.posts(author,body,repost_of) values(me,p_body,p_repost_of) returning * into v;
  if p_poll is not null then
    if array_length(p_poll,1) not between 2 and 4 then raise exception 'bad poll' using errcode='22023'; end if;
    insert into app.polls(post_id,options,closes_at) values(v.id,p_poll,case when p_hours is null then null else now()+make_interval(hours=>least(greatest(p_hours,1),168)) end);
  end if;
  return app.post_json(v,me);
end $$;

-- the thanks button: one per member per post, and not on your own post.
create or replace function api.post_thank(p_id bigint) returns int language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_author uuid;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_thank',30);
  select author into v_author from app.posts where id=p_id and deleted_at is null;
  if v_author is null then raise exception 'unknown post' using errcode='22023'; end if;
  if v_author=me then raise exception 'not on your own post' using errcode='22023'; end if;
  insert into app.post_thanks(post_id,user_id) values(p_id,me) on conflict do nothing;
  if v_author is not null then perform app.notify(v_author,'system','حد شكرك على منشورك','post:'||p_id); end if;
  return (select count(*) from app.post_thanks where post_id=p_id);
end $$;

create or replace function api.post_unthank(p_id bigint) returns int language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_unthank',30);
  delete from app.post_thanks where post_id=p_id and user_id=me;
  return (select count(*) from app.post_thanks where post_id=p_id);
end $$;

-- the best answer: the post's author (or staff) marks one comment on their own post. One per post.
create or replace function api.comment_best(p_comment bigint) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); c app.comments; v_author uuid;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('comment_best',20);
  select * into c from app.comments where id=p_comment;
  if c.id is null then raise exception 'unknown comment' using errcode='22023'; end if;
  select author into v_author from app.posts where id=c.post_id;
  if v_author is null then raise exception 'unknown post' using errcode='22023'; end if;
  if v_author<>me and not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then
    raise exception 'forbidden' using errcode='42501';
  end if;
  update app.comments set best=false where post_id=c.post_id and best;
  update app.comments set best=true where id=p_comment;
  perform app.notify(c.author,'system','إجابتك اتعلمت كأحسن إجابة','post:'||c.post_id);
end $$;

-- ---------- status line ----------
create or replace function api.set_status_line(p_text text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('status_line',10);
  v := btrim(coalesce(p_text,''));
  if v <> '' and char_length(v) < 1 then raise exception 'bad status' using errcode='22023'; end if;
  update app.profiles set status_line = nullif(v,'') where id=me;
  if not found then raise exception 'no profile' using errcode='22023'; end if;
end $$;

create or replace function api.status_line(p_username text) returns text language plpgsql volatile security definer set search_path='' as $$
begin
  perform app.public_rate('status:'||lower(coalesce(p_username,'')), 120);
  return (select p.status_line from app.profiles p where lower(p.username)=lower(btrim(coalesce(p_username,''))) and coalesce(p.completed,false));
end $$;

revoke all on function app.notify_body_mentions(text,uuid,text), app.post_mentions(), app.comment_mentions() from public, anon, authenticated;
revoke all on function api.post_create(text,text[],int,bigint), api.post_thank(bigint), api.post_unthank(bigint),
  api.comment_best(bigint), api.set_status_line(text), api.status_line(text) from public, anon;
grant execute on function api.post_create(text,text[],int,bigint), api.post_thank(bigint), api.post_unthank(bigint),
  api.comment_best(bigint), api.set_status_line(text), api.status_line(text) to authenticated;
notify pgrst, 'reload schema';
