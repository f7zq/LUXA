-- 163: members can review and cancel their own future scheduled posts.
-- A scheduled post is private to its author until publication; cancellation is permanent for that scheduled item.
create or replace function api.my_scheduled_posts()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'body', p.body,
      'scheduled_for', p.scheduled_for,
      'poll_options', (select to_jsonb(pl.options) from app.polls pl where pl.post_id=p.id)
    ) order by p.scheduled_for asc)
    from (select id, body, scheduled_for from app.posts
      where author=me and deleted_at is null and scheduled_for>now()
      order by scheduled_for asc limit 50) p
  ), '[]'::jsonb));
end $$;

create or replace function api.scheduled_post_cancel(p_id bigint)
returns void language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('scheduled_post_cancel',10);
  delete from app.posts
    where id=p_id and author=me and deleted_at is null and scheduled_for>now();
  if not found then raise exception 'scheduled post unavailable' using errcode='42501'; end if;
end $$;

revoke all on function api.my_scheduled_posts(), api.scheduled_post_cancel(bigint) from public, anon;
grant execute on function api.my_scheduled_posts(), api.scheduled_post_cancel(bigint) to authenticated;
notify pgrst, 'reload schema';
