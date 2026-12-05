-- 033_events.sql — phase 9 events: the double-XP hour, 48-hour challenges, the monthly marathon, seasons,
-- the live race, the community mission and the hall of fame.
-- One table holds every event and one window rule decides when it runs. Progress is never sent by the browser:
-- it is computed on the server from the tables that already record what the member did (app.xp_log,
-- app.daily_activity, app.unit_passed) inside the event's own window. A reward is minted only by app.gift_xp.
-- Idempotent.

create table if not exists app.events(
  id bigserial primary key,
  kind text not null check (kind in ('double_xp','challenge','marathon','season','race','mission')),
  title text not null,
  body text not null default '',
  metric text not null default 'xp' check (metric in ('xp','lessons','units')),
  goal int not null default 0,
  reward_xp int not null default 0,
  multiplier int not null default 2,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint events_title_len check (char_length(btrim(title)) between 2 and 120),
  constraint events_body_len check (char_length(body) <= 400),
  constraint events_goal_range check (goal between 0 and 1000000),
  constraint events_reward_range check (reward_xp between 0 and 1000),
  constraint events_mult_range check (multiplier between 2 and 5),
  constraint events_window check (ends_at > starts_at),
  constraint events_window_len check (ends_at - starts_at <= interval '400 days')
);
create index if not exists events_window_idx on app.events(starts_at, ends_at);
create index if not exists events_kind_idx on app.events(kind, active);

create table if not exists app.event_claims(
  event_id bigint not null references app.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  value int not null default 0,
  amount int not null default 0,
  at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create table if not exists app.hall_of_fame(
  id bigserial primary key,
  event_id bigint references app.events(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  label text not null default '',
  place int not null default 0,
  value int not null default 0,
  at timestamptz not null default now()
);
create index if not exists hall_at_idx on app.hall_of_fame(at desc);
alter table app.events enable row level security;
alter table app.event_claims enable row level security;
alter table app.hall_of_fame enable row level security;

-- What one member did inside one window, by the metric the event counts.
create or replace function app.event_value(p_user uuid, p_metric text, p_from timestamptz, p_to timestamptz)
returns int language plpgsql stable security definer set search_path='' as $$
declare v int := 0; d_from date; d_to date;
begin
  if p_user is null then return 0; end if;
  d_from := (p_from at time zone 'Africa/Cairo')::date;
  d_to := (p_to at time zone 'Africa/Cairo')::date;
  if p_metric = 'xp' then
    select coalesce(sum(amount),0) into v from app.xp_log
      where user_id = p_user and at >= p_from and at < p_to and kind <> 'adjust';
  elsif p_metric = 'lessons' then
    select coalesce(sum(lessons),0) into v from app.daily_activity
      where user_id = p_user and day between d_from and d_to;
  elsif p_metric = 'units' then
    select count(*) into v from app.unit_passed
      where user_id = p_user and passed_at >= p_from and passed_at < p_to;
  end if;
  return coalesce(v,0);
end $$;

-- The same metric summed over every member: only the community mission uses it.
create or replace function app.event_total(p_metric text, p_from timestamptz, p_to timestamptz)
returns int language plpgsql stable security definer set search_path='' as $$
declare v int := 0; d_from date; d_to date;
begin
  d_from := (p_from at time zone 'Africa/Cairo')::date;
  d_to := (p_to at time zone 'Africa/Cairo')::date;
  if p_metric = 'xp' then
    select coalesce(sum(amount),0) into v from app.xp_log
      where at >= p_from and at < p_to and kind <> 'adjust';
  elsif p_metric = 'lessons' then
    select coalesce(sum(lessons),0) into v from app.daily_activity where day between d_from and d_to;
  elsif p_metric = 'units' then
    select count(*) into v from app.unit_passed where passed_at >= p_from and passed_at < p_to;
  end if;
  return coalesce(v,0);
end $$;

-- The strongest double-XP event running right now, or 1 when none is.
create or replace function app.event_multiplier() returns int language sql stable security definer set search_path='' as $$
  select coalesce(max(multiplier),1) from app.events
   where kind = 'double_xp' and active and now() >= starts_at and now() < ends_at
$$;

-- XP is still minted here only. A scheduled double-XP event now doubles it exactly like the owner switch.
create or replace function app.award_xp(p_user uuid, p_kind text, p_base int) returns int language plpgsql security definer set search_path='' as $$
declare amt int := p_base; cap int := app.setting('xp_daily_cap',300); got int; mult int := 1;
begin
  if p_base <= 0 then return 0; end if;
  if extract(epoch from now()) < app.setting('xp_boost_until',0) then amt := amt * 2; end if;
  mult := app.event_multiplier();
  if mult > 1 then amt := amt * mult; end if;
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

-- The points page keeps its single "double XP is on" light, now fed by the switch and by a running event.
create or replace function api.points_me() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); xp int; lv int; today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  xp := app.xp_total(me); lv := app.level_of(xp);
  return jsonb_build_object('xp',xp,'level',lv,'level_from',((lv-1)^2*50)::int,'level_to',(lv^2*50)::int,
    'today',(select coalesce(sum(amount),0) from app.xp_log where user_id=me and day=today and kind not in ('treasure','bonus','adjust')),
    'cap',app.setting('xp_daily_cap',300),'streak',app.streak_of(me),
    'week',(select coalesce(sum(amount),0) from app.xp_log where user_id=me and at>=date_trunc('week',now())),
    'badges',coalesce((select jsonb_agg(code order by at) from app.user_badges where user_id=me),'[]'::jsonb),
    'treasure_open',not exists(select 1 from app.treasure_claims where user_id=me and day=today),
    'boost',extract(epoch from now()) < app.setting('xp_boost_until',0) or app.event_multiplier() > 1);
end $$;

-- The member's view: every event that is running or ended within the last week, with his own progress inside it.
create or replace function api.events_active() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_now timestamptz := now();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('events_active', 120);
  return jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'title', e.title, 'body', e.body,
      'metric', e.metric, 'goal', e.goal, 'reward_xp', e.reward_xp, 'multiplier', e.multiplier,
      'starts_at', e.starts_at, 'ends_at', e.ends_at,
      'running', v_now >= e.starts_at and v_now < e.ends_at,
      'mine', app.event_value(me, e.metric, e.starts_at, e.ends_at),
      'total', case when e.kind = 'mission' then app.event_total(e.metric, e.starts_at, e.ends_at) else 0 end,
      'claimed', exists (select 1 from app.event_claims c where c.event_id = e.id and c.user_id = me),
      'claimable', e.kind in ('challenge','marathon','mission') and e.active
        and v_now >= e.starts_at and v_now < e.ends_at + interval '48 hours'
        and not exists (select 1 from app.event_claims c where c.event_id = e.id and c.user_id = me)
        and (case when e.kind = 'mission'
              then app.event_total(e.metric, e.starts_at, e.ends_at) >= e.goal
                   and app.event_value(me, e.metric, e.starts_at, e.ends_at) > 0
              else app.event_value(me, e.metric, e.starts_at, e.ends_at) >= e.goal end)
    ) order by e.starts_at desc)
    from app.events e
    where e.active and e.ends_at > v_now - interval '7 days'
  ), '[]'::jsonb));
end $$;

-- A reward is claimed once, and only after the server itself sees the goal met.
create or replace function api.event_claim(p_id bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); e app.events; v_value int := 0; v_total int := 0; v_amt int := 0;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('event_claim', 30);
  select * into e from app.events where id = p_id and active;
  if e.id is null then raise exception 'no such event' using errcode='22023'; end if;
  if e.kind in ('race','season','double_xp') then raise exception 'not claimable' using errcode='22023'; end if;
  if now() < e.starts_at then raise exception 'not started' using errcode='22023'; end if;
  if now() >= e.ends_at + interval '48 hours' then raise exception 'closed' using errcode='22023'; end if;
  if exists (select 1 from app.event_claims where event_id = e.id and user_id = me) then
    raise exception 'already claimed' using errcode='22023';
  end if;
  v_value := app.event_value(me, e.metric, e.starts_at, e.ends_at);
  if e.kind = 'mission' then
    v_total := app.event_total(e.metric, e.starts_at, e.ends_at);
    if v_total < e.goal then raise exception 'goal not reached' using errcode='22023'; end if;
    if v_value < 1 then raise exception 'no contribution' using errcode='22023'; end if;
  elsif v_value < e.goal then
    raise exception 'goal not reached' using errcode='22023';
  end if;
  insert into app.event_claims(event_id, user_id, value, amount) values(e.id, me, v_value, 0);
  if e.reward_xp > 0 then v_amt := app.gift_xp(me, e.reward_xp); end if;
  update app.event_claims set amount = v_amt where event_id = e.id and user_id = me;
  return jsonb_build_object('claimed', true, 'xp', v_amt, 'value', v_value);
end $$;

-- The board of one event (race, season, marathon): the same metric, everyone in the window, kids mode hidden.
create or replace function api.event_board(p_id bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); e app.events; v_now timestamptz := now();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('event_board', 120);
  select * into e from app.events where id = p_id;
  if e.id is null then raise exception 'no such event' using errcode='22023'; end if;
  return jsonb_build_object('id', e.id, 'kind', e.kind, 'title', e.title, 'goal', e.goal, 'metric', e.metric,
    'ends_at', e.ends_at, 'running', v_now >= e.starts_at and v_now < e.ends_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('rank', r.rn, 'username', r.username,
        'name', coalesce(r.display_name, r.username), 'value', r.v, 'mine', r.id = me) order by r.rn)
      from (
        select * from (
          select p.id, p.username, p.display_name,
                 app.event_value(p.id, e.metric, e.starts_at, e.ends_at) as v,
                 row_number() over (order by app.event_value(p.id, e.metric, e.starts_at, e.ends_at) desc, p.username) as rn
          from app.profiles p
          where not p.kids_mode
        ) q
        where q.v > 0
        order by q.rn
        limit 50
      ) r
    ), '[]'::jsonb));
end $$;

-- The hall of fame is public: it is the record of who won what, with no private data in it.
create or replace function api.hall_of_fame() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform app.public_rate('hall', 3000);
  return jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object('id', h.hid, 'kind', h.kind, 'label', h.label, 'place', h.place,
      'value', h.value, 'at', h.at,
      'username', h.username, 'name', coalesce(h.display_name, h.username)) order by h.at desc, h.place)
    from (
      select hf.id as hid, hf.kind, hf.label, hf.place, hf.value, hf.at, pp.username, pp.display_name
      from app.hall_of_fame hf join app.profiles pp on pp.id = hf.user_id
      where not pp.kids_mode
      order by hf.at desc, hf.place
      limit 60
    ) h
  ), '[]'::jsonb));
end $$;

-- Staff: create or edit one event. The window and the metric are the only things the panel can choose.
create or replace function api.admin_event_save(
  p_id bigint, p_kind text, p_title text, p_body text, p_metric text,
  p_goal int, p_reward int, p_multiplier int, p_starts timestamptz, p_ends timestamptz, p_active boolean
) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v_id bigint; v_kind text := lower(btrim(coalesce(p_kind,'')));
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_event_save', 60);
  if v_kind not in ('double_xp','challenge','marathon','season','race','mission') then
    raise exception 'bad kind' using errcode='22023';
  end if;
  if p_metric is null or lower(btrim(p_metric)) not in ('xp','lessons','units') then
    raise exception 'bad metric' using errcode='22023';
  end if;
  if p_starts is null or p_ends is null or p_ends <= p_starts then
    raise exception 'bad window' using errcode='22023';
  end if;
  if p_ends - p_starts > interval '400 days' then raise exception 'window too long' using errcode='22023'; end if;
  if p_title is null or char_length(btrim(p_title)) < 2 or char_length(p_title) > 120 then
    raise exception 'bad title' using errcode='22023';
  end if;
  if coalesce(p_goal,0) < 0 or coalesce(p_goal,0) > 1000000 then raise exception 'bad goal' using errcode='22023'; end if;
  if coalesce(p_reward,0) < 0 or coalesce(p_reward,0) > 1000 then raise exception 'bad reward' using errcode='22023'; end if;
  if coalesce(p_multiplier,2) < 2 or coalesce(p_multiplier,2) > 5 then raise exception 'bad multiplier' using errcode='22023'; end if;
  if v_kind in ('challenge','marathon','mission') and coalesce(p_goal,0) < 1 then
    raise exception 'goal required' using errcode='22023';
  end if;
  if p_id is null then
    insert into app.events(kind, title, body, metric, goal, reward_xp, multiplier, starts_at, ends_at, active, created_by)
    values(v_kind, btrim(p_title), left(coalesce(p_body,''),400), lower(btrim(p_metric)),
           coalesce(p_goal,0), coalesce(p_reward,0), coalesce(p_multiplier,2), p_starts, p_ends, coalesce(p_active,true), me)
    returning id into v_id;
    insert into app.mod_actions(actor, action, reason) values(me, 'note', left('event created: ' || v_kind || ' ' || btrim(p_title), 500));
  else
    update app.events set kind = v_kind, title = btrim(p_title), body = left(coalesce(p_body,''),400),
      metric = lower(btrim(p_metric)), goal = coalesce(p_goal,0), reward_xp = coalesce(p_reward,0),
      multiplier = coalesce(p_multiplier,2), starts_at = p_starts, ends_at = p_ends, active = coalesce(p_active,true)
      where id = p_id returning id into v_id;
    if v_id is null then raise exception 'no such event' using errcode='22023'; end if;
  end if;
  return (select jsonb_build_object('id', e.id, 'kind', e.kind, 'title', e.title, 'goal', e.goal, 'reward_xp', e.reward_xp,
    'starts_at', e.starts_at, 'ends_at', e.ends_at, 'active', e.active) from app.events e where e.id = v_id);
end $$;

create or replace function api.admin_events() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_now timestamptz := now();
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_events', 120);
  return jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object('id', e.id, 'kind', e.kind, 'title', e.title, 'body', e.body,
      'metric', e.metric, 'goal', e.goal, 'reward_xp', e.reward_xp, 'multiplier', e.multiplier,
      'starts_at', e.starts_at, 'ends_at', e.ends_at, 'active', e.active,
      'running', v_now >= e.starts_at and v_now < e.ends_at,
      'joined', app.event_total(e.metric, e.starts_at, e.ends_at),
      'claimed', (select count(*) from app.event_claims c where c.event_id = e.id),
      'finished', exists (select 1 from app.hall_of_fame h where h.event_id = e.id)) order by e.starts_at desc)
    from app.events e limit 100
  ), '[]'::jsonb));
end $$;

-- Closing a race or a season writes its winners into the hall of fame and pays the three places, once.
create or replace function api.admin_event_finish(p_id bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); e app.events; r record; v_place int := 0; v_pay int; v_winners int := 0;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_event_finish', 30);
  select * into e from app.events where id = p_id;
  if e.id is null then raise exception 'no such event' using errcode='22023'; end if;
  if e.kind not in ('race','season','marathon','challenge','mission') then
    raise exception 'not finishable' using errcode='22023';
  end if;
  if exists (select 1 from app.hall_of_fame where event_id = e.id) then
    raise exception 'already finished' using errcode='22023';
  end if;
  for r in
    select p.id, p.username, app.event_value(p.id, e.metric, e.starts_at, e.ends_at) as v
    from app.profiles p
    where not p.kids_mode
    order by app.event_value(p.id, e.metric, e.starts_at, e.ends_at) desc, p.username
    limit 3
  loop
    exit when r.v <= 0;
    v_place := v_place + 1;
    insert into app.hall_of_fame(event_id, user_id, kind, label, place, value)
      values(e.id, r.id, e.kind, left(e.title, 120), v_place, r.v);
    v_pay := case v_place when 1 then e.reward_xp when 2 then e.reward_xp / 2 when 3 then e.reward_xp / 4 else 0 end;
    if v_pay > 0 then perform app.gift_xp(r.id, least(v_pay, 1000)); end if;
    v_winners := v_winners + 1;
  end loop;
  update app.events set active = false where id = e.id;
  insert into app.mod_actions(actor, action, reason)
    values(me, 'note', left('event finished: ' || e.kind || ' ' || e.title || ' (' || v_winners || ')', 500));
  return jsonb_build_object('finished', true, 'winners', v_winners);
end $$;

revoke execute on function api.events_active() from public, anon;
revoke execute on function api.event_claim(bigint) from public, anon;
revoke execute on function api.event_board(bigint) from public, anon;
revoke execute on function api.hall_of_fame() from public;
revoke execute on function api.admin_event_save(bigint,text,text,text,text,int,int,int,timestamptz,timestamptz,boolean) from public, anon;
revoke execute on function api.admin_events() from public, anon;
revoke execute on function api.admin_event_finish(bigint) from public, anon;
grant execute on function api.events_active() to authenticated;
grant execute on function api.event_claim(bigint) to authenticated;
grant execute on function api.event_board(bigint) to authenticated;
grant execute on function api.hall_of_fame() to anon, authenticated;
grant execute on function api.admin_event_save(bigint,text,text,text,text,int,int,int,timestamptz,timestamptz,boolean) to authenticated;
grant execute on function api.admin_events() to authenticated;
grant execute on function api.admin_event_finish(bigint) to authenticated;
