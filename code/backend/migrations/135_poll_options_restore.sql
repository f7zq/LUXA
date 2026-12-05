-- 135: poll option checks (blank, null, over 120 characters, trimmed) were added in 060 and lost when 094 rewrote
-- post_create. Found by running the PGlite suite again. Same function as 132 with the checks back, before the insert.
CREATE OR REPLACE FUNCTION api.post_create(p_body text, p_poll text[] DEFAULT NULL::text[], p_hours integer DEFAULT NULL::integer, p_repost_of bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); v app.posts; n int; cap int := app.setting('posts_per_day',20); o app.posts; v_new boolean; opts text[];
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
  if p_poll is not null then
    if coalesce(array_length(p_poll,1),0) not between 2 and 4 then raise exception 'bad poll' using errcode='22023'; end if;
    select array_agg(btrim(x)) into opts from unnest(p_poll) x;
    if exists (select 1 from unnest(opts) x where x is null or x='' or char_length(x)>120) then raise exception 'bad poll option' using errcode='22023'; end if;
  end if;
  insert into app.posts(author,body,repost_of,review_state) values(me,p_body,p_repost_of,case when v_new then 'pending' else 'ok' end) returning * into v;
  if p_poll is not null then
    insert into app.polls(post_id,options,closes_at) values(v.id,opts,case when p_hours is null then null else now()+make_interval(hours=>least(greatest(p_hours,1),168)) end);
  end if;
  return app.post_json(v,me);
end $function$;
