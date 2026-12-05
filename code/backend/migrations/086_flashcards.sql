-- 086: flashcards as their own section. A deck of dictionary words, and the member's own mark on each word (known or
-- bring it back). Nothing here touches the spaced-repetition ladder; the card section only remembers what he said.
create table if not exists app.flash_seen(
  user_id uuid not null references auth.users(id) on delete cascade,
  word_en text not null,
  known boolean not null,
  at timestamptz not null default now(),
  primary key (user_id, word_en));
alter table app.flash_seen enable row level security;

create or replace function api.flash_deck(p_level text default null, p_theme text default null, p_limit int default 20)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_n int := least(greatest(coalesce(p_limit,20),1),50);
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object('word', d.word_en, 'ar', d.word_ar, 'pos', d.pos, 'ipa', d.ipa,
      'level', d.level, 'theme', d.theme, 'def', d.def_en, 'expl', d.ar_expl,
      'ex', coalesce(d.examples, '[]'::jsonb), 'known', d.known) order by ord)
    from (
      select d.*, s.known, random() as ord
      from app.dictionary d
      left join app.flash_seen s on s.user_id = me and s.word_en = d.word_en
      where (p_level is null or p_level = '' or d.level = p_level)
        and (p_theme is null or p_theme = '' or d.theme = p_theme)
        and coalesce(s.known, false) = false
      order by coalesce(s.at, 'epoch'::timestamptz) asc, random()
      limit v_n) d), '[]'::jsonb),
    'known', (select count(*) from app.flash_seen where user_id = me and known),
    'total', (select count(*) from app.dictionary));
end $fn$;

create or replace function api.flash_mark(p_word text, p_known boolean)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('flash_mark', 240);
  if not exists (select 1 from app.dictionary where word_en = p_word) then raise exception 'not found' using errcode='22023'; end if;
  insert into app.flash_seen(user_id, word_en, known) values (me, p_word, coalesce(p_known,false))
    on conflict (user_id, word_en) do update set known = excluded.known, at = now();
  return jsonb_build_object('known', (select count(*) from app.flash_seen where user_id = me and known),
    'seen', (select count(*) from app.flash_seen where user_id = me));
end $fn$;

create or replace function api.flash_themes() returns jsonb language plpgsql stable security definer set search_path='' as $fn$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('levels', coalesce((select jsonb_agg(l order by l) from (select distinct level l from app.dictionary where level is not null) q), '[]'::jsonb),
    'themes', coalesce((select jsonb_agg(t order by t) from (select distinct theme t from app.dictionary where theme is not null) q2), '[]'::jsonb));
end $fn$;

revoke all on function api.flash_deck(text,text,int), api.flash_mark(text,boolean), api.flash_themes() from public, anon;
grant execute on function api.flash_deck(text,text,int), api.flash_mark(text,boolean), api.flash_themes() to authenticated;
notify pgrst, 'reload schema';
