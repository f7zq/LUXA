-- 087: the speed challenge. A run is a set of words against a clock; the server holds the clock and the right answers,
-- so a page cannot stretch the time or score itself.
create table if not exists app.speed_runs(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  q jsonb not null,
  answered int not null default 0,
  correct int not null default 0,
  finished_at timestamptz);
create index if not exists speed_user_idx on app.speed_runs(user_id, id desc);
alter table app.speed_runs enable row level security;

create or replace function api.speed_start(p_seconds int default 60, p_n int default 20)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_n int := least(greatest(coalesce(p_n,20),5),30);
  v_secs int := least(greatest(coalesce(p_seconds,60),30),180); v_q jsonb; v_id bigint; v_end timestamptz; v_shuf jsonb;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('speed_start',10);
  -- every question: the English word, its own Arabic meaning, and three other meanings; the right one sits in a random slot
  select jsonb_agg(jsonb_build_object('id', e.i, 'w', e.word_en, 'o', e.opts, 'a', e.slot) order by e.i) into v_q
  from (
    select row_number() over () - 1 as i, w.word_en, w.slot,
      (select jsonb_agg(case when z.n = w.slot then w.word_ar else z.dist end order by z.n) from (
         select gs.n, (select p.word_ar from app.dictionary p
                       where p.word_ar is not null and p.word_ar <> w.word_ar
                       order by random() offset gs.n limit 1) as dist
         from generate_series(0,3) gs(n)) z) as opts
    from (select d.word_en, d.word_ar, (floor(random() * 4))::int as slot
          from app.dictionary d where d.word_ar is not null order by random() limit v_n) w) e;
  v_end := now() + make_interval(secs => v_secs);
  insert into app.speed_runs(user_id, ends_at, q) values (me, v_end, v_q) returning id into v_id;
  return jsonb_build_object('run', v_id, 'ends_at', v_end,
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', (q->>'id')::int, 'w', q->>'w', 'o', q->'o') order by (q->>'id')::int)
      from jsonb_array_elements(v_q) q), '[]'::jsonb));
end $fn$;

create or replace function api.speed_answer(p_run bigint, p_qid int, p_choice int)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); r app.speed_runs; v_q jsonb; v_right int; v_ok boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('speed_answer',240);
  select * into r from app.speed_runs where id = p_run and user_id = me;
  if not found then raise exception 'not found' using errcode='22023'; end if;
  if r.finished_at is not null then raise exception 'finished' using errcode='22023'; end if;
  if now() > r.ends_at + interval '5 seconds' then raise exception 'time up' using errcode='22023'; end if;
  select q into v_q from jsonb_array_elements(r.q) q where (q->>'id')::int = p_qid;
  if v_q is null then raise exception 'bad question' using errcode='22023'; end if;
  v_right := (v_q->>'a')::int;
  v_ok := p_choice = v_right;
  update app.speed_runs set answered = answered + 1, correct = correct + case when v_ok then 1 else 0 end where id = p_run;
  return jsonb_build_object('ok', v_ok, 'right', v_right);
end $fn$;

create or replace function api.speed_finish(p_run bigint)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); r app.speed_runs; v_score int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select * into r from app.speed_runs where id = p_run and user_id = me;
  if not found then raise exception 'not found' using errcode='22023'; end if;
  v_score := r.correct * 5;
  update app.speed_runs set finished_at = coalesce(finished_at, now()) where id = p_run;
  return jsonb_build_object('correct', r.correct, 'answered', r.answered, 'score', v_score,
    'best', (select max(correct * 5) from app.speed_runs where user_id = me and finished_at is not null));
end $fn$;

revoke all on function api.speed_start(int,int), api.speed_answer(bigint,int,int), api.speed_finish(bigint) from public, anon;
grant execute on function api.speed_start(int,int), api.speed_answer(bigint,int,int), api.speed_finish(bigint) to authenticated;
notify pgrst, 'reload schema';
