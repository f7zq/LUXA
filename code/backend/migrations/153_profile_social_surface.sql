-- 153: public social profile surface.
-- Exposes only the same published, non-deleted posts that already belong to the public community feed.
-- No email, private session data, account metadata or payment data is returned here.

create or replace function api.profile_social_stats(p_username text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_user uuid; v_me uuid := auth.uid();
begin
  if p_username is null or btrim(p_username) = '' or char_length(btrim(p_username)) > 40 then
    return jsonb_build_object('found',false);
  end if;
  perform app.public_rate('profile-social:' || lower(btrim(p_username)), 120);
  select id into v_user
    from app.profiles
   where lower(username) = lower(btrim(p_username))
     and coalesce(completed,false)
     and not app.is_closed(id)
     and not exists(select 1 from app.user_standing us where us.user_id=app.profiles.id and us.banned_at is not null);
  if v_user is null then return jsonb_build_object('found',false); end if;

  return jsonb_build_object(
    'found',true,
    'posts',(select count(*)::int from app.posts p
             where p.author=v_user and p.deleted_at is null and p.review_state='ok'
               and (p.scheduled_for is null or p.scheduled_for<=now())),
    'followers',(select count(*)::int from app.follows f join app.profiles fp on fp.id=f.follower
      where f.followee=v_user and coalesce(fp.completed,false) and not app.is_closed(fp.id)
        and not exists(select 1 from app.user_standing us where us.user_id=fp.id and us.banned_at is not null)),
    'following',(select count(*)::int from app.follows f join app.profiles fp on fp.id=f.followee
      where f.follower=v_user and coalesce(fp.completed,false) and not app.is_closed(fp.id)
        and not exists(select 1 from app.user_standing us where us.user_id=fp.id and us.banned_at is not null)),
    'i_follow',case when v_me is null then false
                    else exists(select 1 from app.follows f where f.follower=v_me and f.followee=v_user) end,
    'is_self',coalesce(v_me=v_user,false)
  );
end $$;

create or replace function api.profile_posts(p_username text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_user uuid; v_me uuid := auth.uid(); v_items jsonb; v_total int;
begin
  if p_username is null or btrim(p_username) = '' or char_length(btrim(p_username)) > 40 then
    return jsonb_build_object('found',false,'items','[]'::jsonb,'total',0);
  end if;
  perform app.public_rate('profile-posts:' || lower(btrim(p_username)), 100);
  select id into v_user
    from app.profiles
   where lower(username) = lower(btrim(p_username))
     and coalesce(completed,false)
     and not app.is_closed(id)
     and not exists(select 1 from app.user_standing us where us.user_id=app.profiles.id and us.banned_at is not null);
  if v_user is null then
    return jsonb_build_object('found',false,'items','[]'::jsonb,'total',0);
  end if;

  select count(*)::int into v_total
    from app.posts p
   where p.author=v_user and p.deleted_at is null and p.review_state='ok'
     and (p.scheduled_for is null or p.scheduled_for<=now());

  select coalesce(jsonb_agg(
           app.post_json(x.post_row, v_me)
             || jsonb_build_object('mine',coalesce(x.author_id=v_me,false))
           order by x.created_at desc, x.post_id desc), '[]'::jsonb)
    into v_items
    from (
      select p as post_row, p.author as author_id, p.id as post_id, p.created_at
        from app.posts p
       where p.author=v_user and p.deleted_at is null and p.review_state='ok'
         and (p.scheduled_for is null or p.scheduled_for<=now())
       order by p.created_at desc, p.id desc
       limit 12
    ) x;

  return jsonb_build_object(
    'found',true,
    'items',v_items,
    'total',v_total,
    'has_more',v_total>12
  );
end $$;

revoke all on function api.profile_social_stats(text), api.profile_posts(text) from public;
grant usage on schema api to anon, authenticated;
grant execute on function api.profile_social_stats(text), api.profile_posts(text) to anon, authenticated;

notify pgrst, 'reload schema';
