-- 052: the two member reads that had no limiter, and the points cap under a real burst.
--
-- api.points_me and api.leaderboard are the two reads a member can refresh as often as they like, and both of them
-- aggregate app.xp_log. Without a limiter a loop of calls is free work for the database. Both become volatile
-- because app.rate_limit writes the hit, and both take the same 120-a-minute window the other member reads use.
--
-- app.award_xp checks today's total and then inserts. Two awards that arrive at the same moment can both read the
-- total before either insert lands, so the daily cap could be passed once. A per-user advisory lock held to the end
-- of the transaction serialises them, so the second award sees the first one's row.

create or replace function app.award_xp(p_user uuid, p_kind text, p_base int) returns int language plpgsql security definer set search_path='' as $$
declare amt int := p_base; cap int := app.setting('xp_daily_cap',300); got int;
begin
  if p_base <= 0 then return 0; end if;
  perform pg_advisory_xact_lock(hashtext('xp:' || p_user::text));
  if extract(epoch from now()) < app.setting('xp_boost_until',0) then amt := amt * 2; end if;
  if p_kind <> 'treasure' then
    select coalesce(sum(amount),0) into got from app.xp_log
      where user_id=p_user and day=(now() at time zone 'Africa/Cairo')::date and kind not in ('treasure','bonus','adjust');
    amt := least(amt, greatest(cap - got, 0));
  end if;
  if amt <= 0 then return 0; end if;
  insert into app.xp_log(user_id,kind,amount) values(p_user,p_kind,amt);
  perform app.check_badges(p_user);
  return amt;
end $$;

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
    'boost',extract(epoch from now()) < app.setting('xp_boost_until',0));
end $$;

create or replace function api.leaderboard(p_period text default 'week') returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); since timestamptz;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('leaderboard',120);
  since := case p_period when 'week' then date_trunc('week',now()) when 'month' then date_trunc('month',now()) when 'all' then '-infinity'::timestamptz else null end;
  if since is null then raise exception 'bad period' using errcode='22023'; end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('rank',r,'username',username,'name',name,'xp',xp,'level',app.level_of(tot),'mine',uid=me) order by r)
    from (select row_number() over (order by sum(x.amount) desc, p.username) r, p.username, coalesce(p.display_name,p.username) name, sum(x.amount)::int xp,
            app.xp_total(p.id) tot, p.id uid
          from app.xp_log x join app.profiles p on p.id=x.user_id
          where x.at>=since and not p.kids_mode and p.username is not null and not exists (select 1 from app.user_standing s where s.user_id=p.id and s.banned_at is not null)
          group by p.id, p.username, p.display_name order by 1 limit 20) b),'[]'::jsonb),
    'me',(select jsonb_build_object('xp',coalesce(sum(amount),0)::int) from app.xp_log where user_id=me and at>=since));
end $$;

revoke all on function api.points_me() from public;
revoke all on function api.leaderboard(text) from public;
grant execute on function api.points_me() to authenticated;
grant execute on function api.leaderboard(text) to authenticated;
