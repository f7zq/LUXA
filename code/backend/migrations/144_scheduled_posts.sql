-- 144: phase 6 scheduled posts. The posts table already had scheduled_for since 015 and every feed read already hides a
-- post whose time has not come; what was missing is a way to set it. One optional parameter on api.post_create:
-- a plain post or a poll can be scheduled from 5 minutes to 30 days ahead. A repost cannot be scheduled, and a
-- scheduled post from a new member still waits for a human like any first post. Until its time it is invisible in
-- every list, and it appears on its own the moment the time passes — nothing needs to run to publish it.

drop function if exists api.post_create(text, text[], int, bigint);

create or replace function api.post_create(p_body text, p_poll text[] default null, p_hours int default null, p_repost_of bigint default null, p_scheduled_for timestamptz default null)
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
  if p_scheduled_for is not null then
    if p_repost_of is not null then raise exception 'a repost cannot be scheduled' using errcode='22023'; end if;
    if p_scheduled_for < now() + interval '5 minutes' or p_scheduled_for > now() + interval '30 days'
      then raise exception 'bad schedule time' using errcode='22023'; end if;
  end if;
  insert into app.posts(author,body,repost_of,scheduled_for,review_state) values(me,p_body,p_repost_of,p_scheduled_for,case when v_new then 'pending' else 'ok' end) returning * into v;
  if p_poll is not null then
    if array_length(p_poll,1) not between 2 and 4 then raise exception 'bad poll' using errcode='22023'; end if;
    insert into app.polls(post_id,options,closes_at) values(v.id,p_poll,case when p_hours is null then null else now()+make_interval(hours=>least(greatest(p_hours,1),168)) end);
  end if;
  return app.post_json(v,me);
end $$;

revoke all on function api.post_create(text,text[],int,bigint,timestamptz) from public, anon;
grant execute on function api.post_create(text,text[],int,bigint,timestamptz) to authenticated;
