-- 130: training drills. Three server-built drills over the vocabulary: spelling (meaning -> type the word),
-- listen-and-write (the browser speaks the word, the member types it) and sentence (fill the blank in an example).
-- The answer stays on the server in app.drill_pending; the client only sends what the member typed.

create table if not exists app.drill_pending(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('spelling','listen','sentence')),
  answer text not null,
  created_at timestamptz not null default now()
);
alter table app.drill_pending enable row level security;
create index if not exists drill_pending_user on app.drill_pending(user_id, created_at);

create or replace function api.drill_new(p_kind text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_uid uuid := auth.uid(); v_p jsonb; v_w text; v_ex jsonb; v_id bigint; v_try int := 0; v_en text; v_blank text;
begin
  if v_uid is null then raise exception 'auth' using errcode='42501'; end if;
  if p_kind not in ('spelling','listen','sentence') then raise exception 'kind' using errcode='22023'; end if;
  perform app.rate_limit('drill_new', 60);
  delete from app.drill_pending where user_id = v_uid and created_at < now() - interval '1 hour';
  loop
    v_try := v_try + 1;
    select payload into v_p from app.learn_content where ctype='vocabulary' order by random() limit 1;
    v_w := lower(btrim(v_p->>'word'));
    exit when v_w ~ '^[a-z][a-z '' -]*$' and (p_kind <> 'sentence' or exists (
      select 1 from jsonb_array_elements(v_p->'examples') e where (e->>'en') ~* ('\m' || v_w || '\M')));
    if v_try > 40 then raise exception 'busy' using errcode='54000'; end if;
  end loop;
  insert into app.drill_pending(user_id, kind, answer) values (v_uid, p_kind, v_w) returning id into v_id;
  if p_kind = 'spelling' then
    return jsonb_build_object('id', v_id, 'kind', p_kind, 'ar', v_p->>'ar', 'ipa', v_p->>'ipa', 'letters', length(v_w));
  elsif p_kind = 'listen' then
    return jsonb_build_object('id', v_id, 'kind', p_kind, 'say', v_w);
  end if;
  select e into v_ex from jsonb_array_elements(v_p->'examples') e where (e->>'en') ~* ('\m' || v_w || '\M') limit 1;
  v_en := v_ex->>'en';
  v_blank := regexp_replace(v_en, '\m' || v_w || '\M', '_____', 'i');
  return jsonb_build_object('id', v_id, 'kind', p_kind, 'sentence', v_blank, 'ar', v_ex->>'ar');
end $$;
grant execute on function api.drill_new(text) to authenticated;

create or replace function api.drill_check(p_id bigint, p_text text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_uid uuid := auth.uid(); v_a text; v_ok boolean;
begin
  if v_uid is null then raise exception 'auth' using errcode='42501'; end if;
  perform app.rate_limit('drill_check', 120);
  delete from app.drill_pending where id = p_id and user_id = v_uid returning answer into v_a;
  if v_a is null then raise exception 'gone' using errcode='22023'; end if;
  v_ok := lower(regexp_replace(btrim(coalesce(p_text,'')), '\s+', ' ', 'g')) = v_a;
  return jsonb_build_object('ok', v_ok, 'answer', v_a);
end $$;
grant execute on function api.drill_check(bigint, text) to authenticated;
revoke all on function api.drill_new(text) from public, anon;
revoke all on function api.drill_check(bigint, text) from public, anon;
