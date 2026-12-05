-- 103: the "double XP is on" light on the points page lost the event half when 052 rewrote api.points_me for the read
-- limits, so a running double-XP hour lit nothing. It reads both the owner switch and a running event again.
create or replace function api.points_me() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); xp int; lv int; today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('points_me',120);
  xp := app.xp_total(me); lv := app.level_of(xp);
  return jsonb_build_object('xp',xp,'level',lv,'level_from',((lv-1)^2*50)::int,'level_to',(lv^2*50)::int,
    'today',(select coalesce(sum(amount),0) from app.xp_log where user_id=me and day=today and kind not in ('treasure','bonus','adjust')),
    'cap',app.setting('xp_daily_cap',300),'streak',app.streak_of(me),
    'week',(select coalesce(sum(amount),0) from app.xp_log where user_id=me and at>=date_trunc('week',now())),
    'badges',coalesce((select jsonb_agg(code order by at) from app.user_badges where user_id=me),'[]'::jsonb),
    'treasure_open',not exists(select 1 from app.treasure_claims where user_id=me and day=today),
    'boost',extract(epoch from now()) < app.setting('xp_boost_until',0) or app.event_multiplier() > 1);
end $$;
notify pgrst, 'reload schema';
