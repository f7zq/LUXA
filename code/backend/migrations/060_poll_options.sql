-- 060: a poll could be created with an empty option list. array_length on an empty array is null, and both the length
-- check in post_create and the table's own check pass when the value is null, so the two guards agreed on nothing.
-- The list is now measured with coalesce, and an option that is blank after trimming is refused too.
alter table app.polls drop constraint if exists polls_options_check;
alter table app.polls add constraint polls_options_check check (coalesce(array_length(options,1),0) between 2 and 4);

create or replace function api.post_create(p_body text, p_poll text[] default null, p_hours int default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; n int; cap int := app.setting('posts_per_day',20); opts text[];
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post',5);
  p_body := btrim(coalesce(p_body,''));
  if char_length(p_body) not between 1 and 1000 then raise exception 'bad body' using errcode='22023'; end if;
  select count(*) into n from app.posts where author=me and created_at>now()-interval '1 day';
  if n>=cap then raise exception 'daily post limit' using errcode='54000'; end if;
  if p_poll is not null then
    if coalesce(array_length(p_poll,1),0) not between 2 and 4 then raise exception 'bad poll' using errcode='22023'; end if;
    select array_agg(btrim(o)) into opts from unnest(p_poll) o;
    if exists (select 1 from unnest(opts) o where o is null or o='' or char_length(o)>120) then raise exception 'bad poll option' using errcode='22023'; end if;
  end if;
  insert into app.posts(author,body) values(me,p_body) returning * into v;
  if opts is not null then
    insert into app.polls(post_id,options,closes_at) values(v.id,opts,case when p_hours is null then null else now()+make_interval(hours=>least(greatest(p_hours,1),168)) end);
  end if;
  return app.post_json(v,me);
end $$;

revoke execute on function api.post_create(text,text[],int) from public, anon;
grant execute on function api.post_create(text,text[],int) to authenticated;
