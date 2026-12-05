-- 042_supporter.sql — the support item as the owner settled it (prices relayed by main 4 Dec 12:15 AM: 49 / 99 / 549,
-- approved by the owner; the distinction is the gold frame, the name colour and the cover, with no badge and no strip).
-- Money note: the prices below are the owner's own numbers, relayed through main. Nothing here grants or proves anything.
-- Idempotent.

update app.plans set price_egp = 49  where code = 'adult-1m';
update app.plans set price_egp = 99  where code = 'adult-2m';
update app.plans set price_egp = 549 where code = 'adult-12m';

-- A supporter is a member whose paid subscription is still running. Derived, never stored as a flag: it cannot drift.
create or replace function app.is_supporter(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select s.expires_at > now() from app.subscriptions s where s.user_id = p_user), false)
$$;

-- The style row as it is shown: gold is a supporter privilege, so a lapsed subscription falls back to the plain look
-- without erasing what the member chose (the stored row keeps his choice and it comes back if he pays again).
create or replace function app.style_row(p_user uuid) returns app.profile_style language plpgsql stable security definer set search_path='' as $$
declare v app.profile_style; sup boolean;
begin
  select * into v from app.profile_style where user_id = p_user;
  if not found then
    v := row(p_user, 'none'::text, 'default'::text, now())::app.profile_style;
  end if;
  sup := app.is_supporter(p_user);
  if not sup then
    if v.frame = 'gold' then v.frame := 'none'; end if;
    if v.name_color = 'gold' then v.name_color := 'default'; end if;
  end if;
  return v;
end $$;

create or replace function api.my_style() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); s app.profile_style;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  s := app.style_row(me);
  return jsonb_build_object('frame', s.frame, 'name_color', s.name_color, 'supporter', app.is_supporter(me),
    'expires_at', (select expires_at from app.subscriptions where user_id = me));
end $$;

-- Saving my own choice. The two closed lists are unchanged; gold is refused to a member without a running subscription.
create or replace function api.set_style(p_frame text, p_color text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_frame text := lower(btrim(coalesce(p_frame,''))); v_color text := lower(btrim(coalesce(p_color,'')));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('set_style', 30);
  if v_frame not in ('none','gold','navy','green','rose') then raise exception 'bad frame' using errcode='22023'; end if;
  if v_color not in ('default','gold','green','blue','rose') then raise exception 'bad color' using errcode='22023'; end if;
  if (v_frame = 'gold' or v_color = 'gold') and not app.is_supporter(me) then
    raise exception 'gold is for supporters' using errcode='42501';
  end if;
  insert into app.profile_style(user_id, frame, name_color) values(me, v_frame, v_color)
    on conflict(user_id) do update set frame = excluded.frame, name_color = excluded.name_color, updated_at = now();
  return jsonb_build_object('frame', v_frame, 'name_color', v_color);
end $$;

-- The supporter card on the account page: the three packages, the price, and where the member stands.
create or replace function api.support_status() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('support_status', 30);
  return jsonb_build_object(
    'supporter', app.is_supporter(me),
    'expires_at', (select expires_at from app.subscriptions where user_id = me),
    'plans', coalesce((select jsonb_agg(jsonb_build_object('code', p.code, 'months', p.months, 'price', p.price_egp, 'name', p.name_ar)
      order by p.months) from app.plans p where p.active and p.segment = 'adult'), '[]'::jsonb));
end $$;

revoke execute on function api.support_status() from public, anon;
grant execute on function api.support_status() to authenticated;
