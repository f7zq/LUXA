-- 089: the comprehensive level test. One test across every level, available whenever the member wants, and its result is
-- a recommendation for where to start — never a lock. The unit exam stays the gate for progress, as the plan says.
alter table app.test_sessions drop constraint if exists test_sessions_kind_check;
alter table app.test_sessions add constraint test_sessions_kind_check
  check (kind in ('lesson','unit','exam','placement','retry','practice','comprehensive'));

create or replace function api.comp_start()
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_q jsonb := '[]'::jsonb; lv text; v_hard boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('comp_start',6);
  v_hard := coalesce((app.my_consec(me, 'vocabulary')->>'ok')::int,0) >= 5;
  for lv in select x.level from (select distinct p.level, app.level_ord(p.level) as o from app.learn_path p) x order by x.o loop
    v_q := v_q || coalesce(app.make_questions(lv, null, 5, v_hard), '[]'::jsonb);
  end loop;
  if jsonb_array_length(v_q) = 0 then raise exception 'no questions' using errcode='22023'; end if;
  return app.open_session('comprehensive', 'all', v_q);
end $fn$;

-- Grades the test and recommends a starting level: the highest level the member scored 70% or more on, else A1.
create or replace function api.comp_submit(p_session uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_s record; v_review jsonb; v_levels jsonb; v_rec text := 'A1';
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select * into v_s from app.test_sessions where id = p_session and user_id = me and kind = 'comprehensive' and done_at is null for update;
  if not found then raise exception 'unknown session' using errcode='22023'; end if;
  select jsonb_agg(jsonb_build_object('item', q->>'item',
      'ok', coalesce(case when coalesce((q->>'typed')::boolean,false) then app.norm(q->>'answer') = app.norm(p_answers->>(q->>'id')) else q->>'answer' = p_answers->>(q->>'id') end, false))) into v_review
  from jsonb_array_elements(v_s.questions) q;
  select jsonb_agg(jsonb_build_object('level', x.level, 'total', x.total, 'right', x.right, 'pct', x.pct) order by app.level_ord(x.level)) into v_levels
  from (
    select c.level, count(*) as total, count(*) filter (where (r->>'ok')::boolean) as right,
      round(count(*) filter (where (r->>'ok')::boolean) * 100.0 / count(*)) as pct
    from jsonb_array_elements(v_review) r
    join app.learn_content c on c.item_id = r->>'item'
    group by c.level) x;
  select coalesce(max(x.level), 'A1') into v_rec
  from (select e->>'level' as level, (e->>'pct')::int as pct from jsonb_array_elements(coalesce(v_levels,'[]'::jsonb)) e) x
  where x.pct >= 70;
  update app.test_sessions set done_at = now(), score = (select round(avg((e->>'pct')::int)) from jsonb_array_elements(coalesce(v_levels,'[]'::jsonb)) e) where id = p_session;
  return jsonb_build_object('levels', coalesce(v_levels, '[]'::jsonb), 'recommended', v_rec,
    'my_level', app.my_level(me));
end $fn$;

revoke all on function api.comp_start(), api.comp_submit(uuid, jsonb) from public, anon;
grant execute on function api.comp_start(), api.comp_submit(uuid, jsonb) to authenticated;
notify pgrst, 'reload schema';
