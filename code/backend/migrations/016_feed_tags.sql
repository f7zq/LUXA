-- 016_feed_tags.sql — hashtag pages: the feed can be filtered by one tag. The tag is validated, then matched as a whole word.
-- Mentions (@name) are links in the page; a mention notification arrives with the notification centre (phase 7). Idempotent.
drop function if exists api.feed_list(bigint, boolean);
create or replace function api.feed_list(p_before bigint default null, p_following boolean default false, p_tag text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if p_tag is not null and p_tag !~ '^[[:alnum:]_]{1,30}$' then raise exception 'bad tag' using errcode='22023'; end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(app.post_json(x,me) order by x.pinned desc, x.created_at desc) from (
    select * from app.posts q
    where q.deleted_at is null and (q.scheduled_for is null or q.scheduled_for<=now())
      and (p_before is null or q.id<p_before)
      and (p_tag is null or q.body ~* ('(^|[^[:alnum:]_])#'||p_tag||'($|[^[:alnum:]_])'))
      and (not p_following or q.author in (select followee from app.follows where follower=me) or q.author=me)
    order by q.pinned desc, q.created_at desc limit 20) x),'[]'::jsonb));
end $$;
revoke all on function api.feed_list(bigint,boolean,text) from public, anon;
grant execute on function api.feed_list(bigint,boolean,text) to authenticated;
