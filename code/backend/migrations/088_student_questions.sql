-- 088: student questions with peer answers. A member asks, others answer, the asker marks the answer that helped him and
-- everyone else can vote an answer up or down. Text only; every write is checked by a security definer function.
create table if not exists app.student_questions(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 140),
  body text not null check (char_length(body) between 1 and 2000),
  activity text,
  created_at timestamptz not null default now(),
  closed_at timestamptz);
create table if not exists app.student_answers(
  id bigserial primary key,
  qid bigint not null references app.student_questions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  at timestamptz not null default now(),
  accepted boolean not null default false);
create index if not exists q_answers_idx on app.student_answers(qid, id);
create table if not exists app.answer_votes(
  answer_id bigint not null references app.student_answers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  value int not null check (value in (1, -1)),
  at timestamptz not null default now(),
  primary key (answer_id, user_id));
alter table app.student_questions enable row level security;
alter table app.student_answers enable row level security;
alter table app.answer_votes enable row level security;

create or replace function api.q_ask(p_title text, p_body text, p_activity text default null)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('q_ask',10);
  if char_length(btrim(coalesce(p_title,''))) not between 3 and 140 then raise exception 'bad title' using errcode='22023'; end if;
  if char_length(btrim(coalesce(p_body,''))) not between 1 and 2000 then raise exception 'bad body' using errcode='22023'; end if;
  insert into app.student_questions(user_id, title, body, activity)
    values (me, btrim(p_title), btrim(p_body), nullif(btrim(coalesce(p_activity,'')), '')) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $fn$;

create or replace function api.q_list(p_limit int default 20, p_mine boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_n int := least(greatest(coalesce(p_limit,20),1),50);
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title, 'at', q.created_at, 'closed', q.closed_at is not null,
      'mine', q.user_id = me, 'author', app.display_of(q.user_id),
      'answers', (select count(*) from app.student_answers a where a.qid = q.id),
      'accepted', exists(select 1 from app.student_answers a where a.qid = q.id and a.accepted)) order by q.id desc)
    from (select * from app.student_questions where (not p_mine or user_id = me) order by id desc limit v_n) q), '[]'::jsonb));
end $fn$;

create or replace function api.q_get(p_id bigint)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare me uuid := auth.uid(); q app.student_questions;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select * into q from app.student_questions where id = p_id;
  if not found then raise exception 'not found' using errcode='22023'; end if;
  return jsonb_build_object('id', q.id, 'title', q.title, 'body', q.body, 'at', q.created_at,
    'closed', q.closed_at is not null, 'mine', q.user_id = me, 'author', app.display_of(q.user_id),
    'answers', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'body', a.body, 'at', a.at,
        'author', app.display_of(a.user_id), 'mine', a.user_id = me, 'accepted', a.accepted,
        'score', (select coalesce(sum(v.value),0) from app.answer_votes v where v.answer_id = a.id),
        'voted', (select v.value from app.answer_votes v where v.answer_id = a.id and v.user_id = me))
      order by a.accepted desc, (select coalesce(sum(v.value),0) from app.answer_votes v where v.answer_id = a.id) desc, a.id)
      from app.student_answers a where a.qid = q.id), '[]'::jsonb));
end $fn$;

create or replace function api.q_answer(p_id bigint, p_body text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); q app.student_questions; v_id bigint;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('q_answer',20);
  select * into q from app.student_questions where id = p_id;
  if not found then raise exception 'not found' using errcode='22023'; end if;
  if q.closed_at is not null then raise exception 'closed' using errcode='22023'; end if;
  if q.user_id = me then raise exception 'own question' using errcode='22023'; end if;
  if char_length(btrim(coalesce(p_body,''))) not between 1 and 2000 then raise exception 'bad body' using errcode='22023'; end if;
  insert into app.student_answers(qid, user_id, body) values (p_id, me, btrim(p_body)) returning id into v_id;
  perform app.notify(q.user_id, 'reply', coalesce((select coalesce(display_name, username) from app.profiles where id = me), '?'), 'q:' || p_id);
  return jsonb_build_object('id', v_id);
end $fn$;

create or replace function api.q_vote(p_answer bigint, p_value int)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); a app.student_answers;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('q_vote',120);
  select * into a from app.student_answers where id = p_answer;
  if not found then raise exception 'not found' using errcode='22023'; end if;
  if a.user_id = me then raise exception 'own answer' using errcode='22023'; end if;
  if p_value not in (1,-1) then raise exception 'bad value' using errcode='22023'; end if;
  insert into app.answer_votes(answer_id, user_id, value) values (p_answer, me, p_value)
    on conflict (answer_id, user_id) do update set value = excluded.value, at = now();
  return jsonb_build_object('score', (select coalesce(sum(value),0) from app.answer_votes where answer_id = p_answer),
    'voted', p_value);
end $fn$;

create or replace function api.q_accept(p_answer bigint)
returns void language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); a app.student_answers; q app.student_questions;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  select * into a from app.student_answers where id = p_answer;
  if not found then raise exception 'not found' using errcode='22023'; end if;
  select * into q from app.student_questions where id = a.qid;
  if q.user_id <> me then raise exception 'forbidden' using errcode='42501'; end if;
  update app.student_answers set accepted = (id = p_answer) where qid = a.qid;
  update app.student_questions set closed_at = now() where id = a.qid and closed_at is null;
  perform app.notify(a.user_id, 'reply', 'accepted', 'q:' || a.qid);
end $fn$;

revoke all on function api.q_ask(text,text,text), api.q_list(int,boolean), api.q_get(bigint), api.q_answer(bigint,text), api.q_vote(bigint,int), api.q_accept(bigint) from public, anon;
grant execute on function api.q_ask(text,text,text), api.q_list(int,boolean), api.q_get(bigint), api.q_answer(bigint,text), api.q_vote(bigint,int), api.q_accept(bigint) to authenticated;
notify pgrst, 'reload schema';
