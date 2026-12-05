-- Slice 8: certificates. Nothing is stored per certificate: eligibility, mastery and the verification code are
-- computed from the learning tables every time, so a certificate can never disagree with the progress it claims.
-- The verification code is an HMAC of (user, level) under a secret that only the database holds, so /verify can
-- recompute it and compare, and no secret ever leaves the server.

create table if not exists app.cert_secret(
  id int primary key check (id = 1),
  secret text not null,
  created_at timestamptz not null default now()
);
-- generated once, never printed, never returned by any function
insert into app.cert_secret(id, secret)
  select 1, replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
  where not exists (select 1 from app.cert_secret where id = 1);
revoke all on app.cert_secret from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then execute 'revoke all on app.cert_secret from anon'; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then execute 'revoke all on app.cert_secret from authenticated'; end if;
end $$;

-- A public endpoint needs its own limiter: app.rate_limit is keyed to a signed-in member, so anonymous calls get
-- a small per-username counter that forgets everything older than an hour.
create table if not exists app.cert_verify_hits(
  key text not null,
  at timestamptz not null default now()
);
create index if not exists cert_verify_hits_at_idx on app.cert_verify_hits(at);
revoke all on app.cert_verify_hits from public;

-- The public code for one member and one level (or the grand certificate when p_level is null).
create or replace function app.cert_code(p_user uuid, p_level text) returns text
language sql stable security definer set search_path='' as $$
  select upper(substr(encode(extensions.hmac(
    convert_to(p_user::text || ':' || coalesce(p_level, 'grand'), 'UTF8'),
    convert_to((select s.secret from app.cert_secret s where s.id = 1), 'UTF8'), 'sha256'), 'hex'), 1, 10))
$$;

-- Mastery and eligibility for one level: every mandatory activity done, and every unit of that level passed.
create or replace function app.cert_level(p_user uuid, p_level text) returns jsonb
language sql stable security definer set search_path='' as $$
  with act as (
    select count(*)::int total, count(*) filter (where pr.done_at is not null)::int done, max(pr.done_at) last_at
    from app.learn_path a
    left join app.learn_progress pr on pr.activity_id = a.activity_id and pr.user_id = p_user
    where a.level = p_level and a.mandatory
  ), units as (
    select count(distinct a.unit)::int total,
           count(distinct up.unit)::int passed
    from app.learn_path a
    left join app.unit_passed up on up.user_id = p_user and up.level = a.level and up.unit = a.unit
    where a.level = p_level
  )
  select jsonb_build_object(
    'level', p_level,
    'ord', app.level_ord(p_level),
    'total', act.total,
    'done', act.done,
    'mastery', case when act.total = 0 then 0 else round(100.0 * act.done / act.total)::int end,
    'units_total', units.total,
    'units_passed', units.passed,
    'eligible', (act.total > 0 and act.done = act.total and units.passed = units.total),
    'done_at', case when act.total > 0 and act.done = act.total and units.passed = units.total then act.last_at else null end,
    'code', app.cert_code(p_user, p_level)
  ) from act, units
$$;

-- Every level for one member, plus the grand certificate across all of them.
create or replace function app.cert_all(p_user uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  with lv as (
    select app.cert_level(p_user, l.level) j from unnest(app.levels()) l(level)
  )
  select jsonb_build_object(
    'levels', (select jsonb_agg(j order by (j->>'ord')::int) from lv),
    'grand', jsonb_build_object(
      'eligible', (select bool_and((j->>'eligible')::boolean) from lv),
      'levels_total', (select count(*)::int from lv),
      'levels_done', (select count(*)::int from lv where (j->>'eligible')::boolean),
      'mastery', (select case when sum((j->>'total')::int) = 0 then 0
                    else round(100.0 * sum((j->>'done')::int) / sum((j->>'total')::int))::int end from lv),
      'done_at', (select max((j->>'done_at')::timestamptz) from lv where (j->>'eligible')::boolean),
      'code', app.cert_code(p_user, null)
    )
  )
$$;

-- My own certificates. Counts and percentages only: nothing here is data the member cannot already see.
create or replace function api.certificates() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('certificates', 60);
  return app.cert_all(auth.uid());
end $$;

-- Public verification: username + code. An unknown member and a wrong code give the same answer, and the
-- function never lists or searches members.
create or replace function api.certificate_verify(p_username text, p_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_code text := upper(trim(coalesce(p_code, ''))); v_lv jsonb; v_grand jsonb; v_name text;
begin
  delete from app.cert_verify_hits where at < now() - interval '1 hour';
  insert into app.cert_verify_hits(key) values (md5(lower(trim(coalesce(p_username, '')))));
  if (select count(*) from app.cert_verify_hits h where h.key = md5(lower(trim(coalesce(p_username, ''))))) > 60 then
    raise exception 'too many checks' using errcode='53400';
  end if;
  if p_username is null or trim(p_username) = '' or char_length(trim(p_username)) > 40 or v_code = '' then
    return jsonb_build_object('valid', false);
  end if;
  select p.id, p.display_name into v_id, v_name from app.profiles p where lower(p.username) = lower(trim(p_username));
  if v_id is null then return jsonb_build_object('valid', false); end if;
  v_grand := app.cert_all(v_id);
  if (v_grand->'grand'->>'code') = v_code and (v_grand->'grand'->>'eligible')::boolean then
    return jsonb_build_object('valid', true, 'level', null, 'kind', 'grand', 'name', v_name,
                              'levels_done', (v_grand->'grand'->>'levels_done')::int,
                              'levels_total', (v_grand->'grand'->>'levels_total')::int,
                              'done_at', v_grand->'grand'->>'done_at');
  end if;
  for v_lv in select j from jsonb_array_elements(v_grand->'levels') j loop
    if (v_lv->>'code') = v_code and (v_lv->>'eligible')::boolean then
      return jsonb_build_object('valid', true, 'level', v_lv->>'level', 'kind', 'level', 'name', v_name,
                                'mastery', (v_lv->>'mastery')::int, 'done_at', v_lv->>'done_at');
    end if;
  end loop;
  return jsonb_build_object('valid', false);
end $$;

-- verification is the only public endpoint on the site: anon needs schema usage to reach it, and execute on it alone
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then execute 'grant usage on schema api to anon'; end if;
end $$;
revoke execute on function api.certificates() from public, anon;
revoke execute on function api.certificate_verify(text, text) from public;
grant execute on function api.certificates() to authenticated;
grant execute on function api.certificate_verify(text, text) to anon, authenticated;
