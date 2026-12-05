-- 028_profile_style.sql — phase 9: a member picks a frame for his avatar and a colour for his name, and both show on the public profile.
-- The choices are a closed list, so the browser can never send a class or a colour of its own.
-- Idempotent.

create table if not exists app.profile_style(
  user_id uuid primary key references auth.users(id) on delete cascade,
  frame text not null default 'none' check (frame in ('none','gold','navy','green','rose')),
  name_color text not null default 'default' check (name_color in ('default','gold','green','blue','rose')),
  updated_at timestamptz not null default now()
);
alter table app.profile_style enable row level security;

create or replace function app.style_row(p_user uuid) returns app.profile_style language sql stable security definer set search_path='' as $$
  select coalesce((select s from app.profile_style s where s.user_id = p_user),
                  row(p_user, 'none'::text, 'default'::text, now())::app.profile_style)
$$;

-- My own choice, for the account page.
create or replace function api.my_style() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); s app.profile_style;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  s := app.style_row(me);
  return jsonb_build_object('frame', s.frame, 'name_color', s.name_color);
end $$;

-- Saving my own choice. Only the two closed lists are accepted.
create or replace function api.set_style(p_frame text, p_color text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_frame text := lower(btrim(coalesce(p_frame,''))); v_color text := lower(btrim(coalesce(p_color,'')));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('set_style', 30);
  if v_frame not in ('none','gold','navy','green','rose') then raise exception 'bad frame' using errcode='22023'; end if;
  if v_color not in ('default','gold','green','blue','rose') then raise exception 'bad color' using errcode='22023'; end if;
  insert into app.profile_style(user_id, frame, name_color) values(me, v_frame, v_color)
    on conflict(user_id) do update set frame = excluded.frame, name_color = excluded.name_color, updated_at = now();
  return jsonb_build_object('frame', v_frame, 'name_color', v_color);
end $$;

-- Anyone may read the style of a public profile (kids-mode profiles keep the plain look).
create or replace function api.profile_style(p_username text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t uuid; s app.profile_style;
begin
  perform app.public_rate('style', 5000);
  select id into t from app.profiles where username = lower(trim(coalesce(p_username,''))) and coalesce(completed,false);
  if t is null then return jsonb_build_object('frame','none','name_color','default'); end if;
  if exists (select 1 from app.profiles p where p.id = t and p.kids_mode) then
    return jsonb_build_object('frame','none','name_color','default');
  end if;
  s := app.style_row(t);
  return jsonb_build_object('frame', s.frame, 'name_color', s.name_color);
end $$;

revoke execute on function api.my_style() from public, anon;
revoke execute on function api.set_style(text,text) from public, anon;
grant execute on function api.my_style() to authenticated;
grant execute on function api.set_style(text,text) to authenticated;
grant execute on function api.profile_style(text) to anon, authenticated;
