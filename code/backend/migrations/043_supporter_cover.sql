-- 043_supporter_cover.sql — the cover, the third part of the supporter distinction (owner's shape, relayed 4 Dec 12:15 AM:
-- gold frame, name colour, cover; no badge, no strip). The cover is a closed list, so the browser never sends a colour
-- or a class of its own, and it is a supporter privilege like the gold frame: a lapsed subscription falls back to none
-- while the member's stored choice is kept.
-- Idempotent.

alter table app.profile_style add column if not exists cover text not null default 'none';
alter table app.profile_style drop constraint if exists profile_style_cover_check;
alter table app.profile_style add constraint profile_style_cover_check
  check (cover in ('none','dawn','night','sea','desert','gold'));

create or replace function app.style_row(p_user uuid) returns app.profile_style language plpgsql stable security definer set search_path='' as $$
declare v app.profile_style; sup boolean;
begin
  select * into v from app.profile_style where user_id = p_user;
  if not found then
    v := row(p_user, 'none'::text, 'default'::text, now(), 'none'::text)::app.profile_style;  -- column order: user_id, frame, name_color, updated_at, cover
  end if;
  sup := app.is_supporter(p_user);
  if not sup then
    if v.frame = 'gold' then v.frame := 'none'; end if;
    if v.name_color = 'gold' then v.name_color := 'default'; end if;
    if v.cover <> 'none' then v.cover := 'none'; end if;
  end if;
  return v;
end $$;

create or replace function api.my_style() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); s app.profile_style;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  s := app.style_row(me);
  return jsonb_build_object('frame', s.frame, 'name_color', s.name_color, 'cover', s.cover,
    'supporter', app.is_supporter(me), 'expires_at', (select expires_at from app.subscriptions where user_id = me));
end $$;

-- Saving the cover alone, so the existing set_style call keeps its shape.
create or replace function api.set_cover(p_cover text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v text := lower(btrim(coalesce(p_cover,'none')));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('set_cover', 30);
  if v not in ('none','dawn','night','sea','desert','gold') then raise exception 'bad cover' using errcode='22023'; end if;
  if v <> 'none' and not app.is_supporter(me) then
    raise exception 'covers are for supporters' using errcode='42501';
  end if;
  insert into app.profile_style(user_id, cover) values(me, v)
    on conflict(user_id) do update set cover = excluded.cover, updated_at = now();
  return jsonb_build_object('cover', v);
end $$;

create or replace function api.profile_style(p_username text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t uuid; s app.profile_style;
begin
  perform app.public_rate('style', 5000);
  select id into t from app.profiles where username = lower(trim(coalesce(p_username,''))) and coalesce(completed,false);
  if t is null then return jsonb_build_object('frame','none','name_color','default','cover','none'); end if;
  if exists (select 1 from app.profiles p where p.id = t and p.kids_mode) then
    return jsonb_build_object('frame','none','name_color','default','cover','none');
  end if;
  s := app.style_row(t);
  return jsonb_build_object('frame', s.frame, 'name_color', s.name_color, 'cover', s.cover);
end $$;

revoke execute on function api.set_cover(text) from public, anon;
grant execute on function api.set_cover(text) to authenticated;
