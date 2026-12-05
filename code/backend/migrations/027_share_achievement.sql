-- 027_share_achievement.sql — phase 9: a member shares a real achievement as a feed post.
-- The text is built here from what the member actually has, and the post is created through api.post_create, so every feed rule
-- (blocked words, first-post review, limits) still applies. One share per achievement: the same badge cannot be posted twice.
-- Idempotent.

create table if not exists app.achievement_shares(
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('badge','level')),
  code text not null,
  post_id bigint,
  at timestamptz not null default now(),
  primary key (user_id, kind, code)
);
alter table app.achievement_shares enable row level security;

create or replace function app.badge_ar(p_code text) returns text language sql immutable set search_path='' as $$
  select case p_code
    when 'first_lesson' then 'أول درس'
    when 'lessons_10' then '10 دروس'
    when 'lessons_50' then '50 درس'
    when 'unit_1' then 'أول وحدة'
    when 'unit_10' then '10 وحدات'
    when 'words_20' then '20 كلمة متقنة'
    when 'streak_3' then '3 أيام متتالية'
    when 'streak_7' then 'أسبوع متتالي'
    when 'streak_30' then 'شهر متتالي'
    when 'xp_500' then '500 نقطة'
    when 'xp_5000' then '5000 نقطة'
    else p_code
  end
$$;

create or replace function api.share_achievement(p_kind text, p_code text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_kind text := lower(btrim(coalesce(p_kind,''))); v_code text := lower(btrim(coalesce(p_code,''))); lv int; body text;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('share_achievement', 10);
  if v_kind = 'badge' then
    if v_code = '' or not exists (select 1 from app.user_badges where user_id=me and code=v_code) then
      raise exception 'not yours' using errcode='42501';
    end if;
    body := 'كسبت شارة «' || app.badge_ar(v_code) || '» في LUXA.';
  elsif v_kind = 'level' then
    lv := app.level_of(app.xp_total(me));
    if v_code = '' then v_code := lv::text; end if;
    if v_code <> lv::text then raise exception 'not yours' using errcode='42501'; end if;
    body := 'وصلت للمستوى ' || lv || ' في LUXA.';
  else
    raise exception 'bad kind' using errcode='22023';
  end if;
  if exists (select 1 from app.achievement_shares where user_id=me and kind=v_kind and code=v_code) then
    raise exception 'already shared' using errcode='23505';
  end if;
  insert into app.achievement_shares(user_id,kind,code) values(me,v_kind,v_code);
  begin
    return api.post_create(body, null, null);
  exception when others then
    delete from app.achievement_shares where user_id=me and kind=v_kind and code=v_code;
    raise;
  end;
end $$;

revoke execute on function api.share_achievement(text,text) from public, anon;
grant execute on function api.share_achievement(text,text) to authenticated;
