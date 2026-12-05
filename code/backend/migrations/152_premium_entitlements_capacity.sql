-- 152: premium members are not subject to free-tier product quotas. Security, anti-spam and abuse rate limits remain
-- active for everyone. The owner can separately switch the site's application capacity profile after upgrading the
-- hosting/storage provider; this flag never pretends to enlarge a provider's hard quota by itself.

insert into app.settings_text(key,value) values ('site_capacity_mode','free')
on conflict(key) do nothing;

create or replace function app.site_capacity_mode() returns text
language sql stable security definer set search_path='' as $$
  select case when app.setting_text('site_capacity_mode','free') = 'expanded' then 'expanded' else 'free' end
$$;

create or replace function api.my_entitlements() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); v_premium boolean; v_expiry timestamptz;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  v_premium := app.is_premium(me);
  select s.expires_at into v_expiry from app.subscriptions s where s.user_id=me;
  return jsonb_build_object(
    'tier', case when v_premium then 'premium' else 'free' end,
    'premium', v_premium,
    'expires_at', v_expiry,
    'site_capacity_mode', app.site_capacity_mode(),
    'daily_post_limit', case when v_premium or app.site_capacity_mode()='expanded' then null else app.setting('posts_per_day',20) end,
    'free_product_quotas_bypassed', v_premium or app.site_capacity_mode()='expanded'
  );
end $$;

create or replace function api.admin_capacity_mode() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_capacity_mode',30);
  return jsonb_build_object('mode',app.site_capacity_mode());
end $$;

create or replace function api.admin_capacity_set(p_mode text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_capacity_set',10);
  if p_mode not in ('free','expanded') then raise exception 'bad capacity mode' using errcode='22023'; end if;
  insert into app.settings_text(key,value,updated_by,updated_at)
    values('site_capacity_mode',p_mode,auth.uid(),now())
    on conflict(key) do update set value=excluded.value,updated_by=excluded.updated_by,updated_at=now();
  return jsonb_build_object('mode',p_mode);
end $$;

-- The daily post count is a product quota, not an abuse-control limit. Premium subscriptions bypass it; the short
-- request rate limit, spam review, new-member link restrictions, content validation and moderation still apply.
create or replace function api.post_create(p_body text, p_poll text[] default null, p_hours int default null,
  p_repost_of bigint default null, p_scheduled_for timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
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
  if n>=cap and not app.is_premium(me) and app.site_capacity_mode()<>'expanded' then raise exception 'daily post limit' using errcode='54000'; end if;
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
  insert into app.posts(author,body,repost_of,scheduled_for,review_state)
    values(me,p_body,p_repost_of,p_scheduled_for,case when v_new then 'pending' else 'ok' end) returning * into v;
  if v_signal is not null and v.review_state = 'ok' then
    update app.posts set review_state='pending', review_note=v_signal where id=v.id;
    select * into v from app.posts where id=v.id;
    insert into app.owner_alerts(kind,user_id,note) values('spam_flag', me, 'post ' || v.id || ': ' || v_signal);
  end if;
  if p_poll is not null then
    if coalesce(array_length(p_poll,1),0) not between 2 and 4 then raise exception 'bad poll' using errcode='22023'; end if;
    if exists(select 1 from unnest(p_poll) x where x is null or btrim(x)='' or char_length(btrim(x))>120)
      then raise exception 'bad poll option' using errcode='22023'; end if;
    insert into app.polls(post_id,options,closes_at) values(v.id,p_poll,
      case when p_hours is null then null else now()+make_interval(hours=>least(greatest(p_hours,1),168)) end);
  end if;
  return app.post_json(v,me);
end $$;

revoke execute on function api.my_entitlements() from public, anon;
revoke execute on function api.admin_capacity_mode() from public, anon;
revoke execute on function api.admin_capacity_set(text) from public, anon;
grant execute on function api.my_entitlements() to authenticated;
grant execute on function api.admin_capacity_mode() to authenticated;
grant execute on function api.admin_capacity_set(text) to authenticated;


-- Suggestions are a product allowance, not an abuse-control limit. Premium members and all members after the
-- owner enables expanded site capacity bypass the free daily count; the per-minute write limiter remains active.
create or replace function api.suggestion_add(p_body text) returns bigint
language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v text; n int; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('suggestion_add',5);
  v := btrim(coalesce(p_body,''));
  if char_length(v) not between 3 and 500 then raise exception 'bad body' using errcode='22023'; end if;
  if not app.is_premium(me) and app.site_capacity_mode()<>'expanded' then
    select count(*) into n from app.suggestions where author=me and created_at > now()-interval '1 day';
    if n >= 3 then raise exception 'daily suggestion limit' using errcode='54000'; end if;
  end if;
  insert into app.suggestions(author,body) values(me,v) returning id into v_id;
  return v_id;
end $$;

revoke execute on function api.suggestion_add(text) from public, anon;
grant execute on function api.suggestion_add(text) to authenticated;
notify pgrst, 'reload schema';
