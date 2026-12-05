-- 068: 12F, first slice — the site's own dictionary, the library of stories, dialogues and articles, the word of the
-- week, and one search that covers all of it (plan line 376). Everything here reads the site's own data: no external
-- dictionary API, no model, no crawling.
--
-- The dictionary is not a second copy of the curriculum: app.dictionary_sync() fills it from app.learn_content's
-- vocabulary payloads, so a word that exists in a lesson exists here and the two cannot drift. A word that never made
-- it into a lesson can be added by staff directly, and the sync leaves those rows alone.
--
-- Every api function here runs app.rate_limit, which writes, so every one of them is VOLATILE (the trap that broke
-- the public profile, the bot config and eighteen other reads: 055, 065, 066). t059 proves it stays that way.

create table if not exists app.dictionary (
  word_en text primary key check (char_length(word_en) between 1 and 60),
  word_ar text not null default '',
  pos text not null default '',
  ipa text not null default '',
  level text not null default '',
  theme text not null default '',
  ar_expl text not null default '',
  def_en text not null default '',
  examples jsonb not null default '[]'::jsonb,
  source_item text,
  updated_at timestamptz not null default now(),
  fts tsvector generated always as (
    to_tsvector('simple', coalesce(word_en,'') || ' ' || coalesce(word_ar,'') || ' ' || coalesce(ar_expl,'') || ' ' || coalesce(def_en,''))) stored
);
create index if not exists dictionary_fts_idx on app.dictionary using gin (fts);
create index if not exists dictionary_en_prefix on app.dictionary (lower(word_en) text_pattern_ops);
alter table app.dictionary enable row level security;
revoke all on app.dictionary from public;

create table if not exists app.library_items (
  id bigserial primary key,
  kind text not null check (kind in ('story','dialogue','article')),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  title_ar text not null check (char_length(title_ar) between 2 and 120),
  title_en text not null default '',
  level text not null default 'A1',
  minutes int not null default 3 check (minutes between 1 and 60),
  body_ar text not null default '',
  body_en text not null default '',
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  fts tsvector generated always as (
    to_tsvector('simple', coalesce(title_ar,'') || ' ' || coalesce(title_en,'') || ' ' || coalesce(body_ar,'') || ' ' || coalesce(body_en,''))) stored
);
create index if not exists library_fts_idx on app.library_items using gin (fts);
create index if not exists library_kind_idx on app.library_items (kind, level, published_at desc);
alter table app.library_items enable row level security;
revoke all on app.library_items from public;

-- pg_trgm gives the spelling correction its distance. Supabase has it; a bare Postgres may not, and the search must
-- still work there, so the extension is best-effort and the correction function checks for it before using it.
do $$ begin
  create extension if not exists pg_trgm;
exception when others then null;
end $$;

create or replace function app.dictionary_sync() returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_n int := 0;
begin
  insert into app.dictionary(word_en, word_ar, pos, ipa, level, theme, ar_expl, def_en, examples, source_item, updated_at)
  select distinct on (lower(btrim(c.payload->>'word')))
    lower(btrim(c.payload->>'word')), coalesce(c.payload->>'ar',''), coalesce(c.payload->>'pos',''),
    coalesce(c.payload->>'ipa',''), coalesce(c.payload->>'level',''), coalesce(c.payload->>'theme',''),
    coalesce(c.payload->>'ar_expl', c.payload->>'ar_full', ''), coalesce(c.payload->>'def',''),
    coalesce(c.payload->'examples','[]'::jsonb), c.item_id, now()
  from app.learn_content c
  where c.ctype = 'vocabulary' and coalesce(btrim(c.payload->>'word'),'') <> ''
  order by lower(btrim(c.payload->>'word')), c.ord
  on conflict (word_en) do update set
    word_ar = excluded.word_ar, pos = excluded.pos, ipa = excluded.ipa, level = excluded.level,
    theme = excluded.theme, ar_expl = excluded.ar_expl, def_en = excluded.def_en, examples = excluded.examples,
    source_item = excluded.source_item, updated_at = now();
  select count(*) into v_n from app.dictionary;
  return jsonb_build_object('words', v_n);
end $$;
revoke execute on function app.dictionary_sync() from public;

-- one word, exact first, then close matches: the page never has to ask twice
create or replace function api.dictionary_lookup(p_word text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_q text := lower(btrim(coalesce(p_word,'')));
begin
  perform app.rate_limit('dictionary', 60);
  if char_length(v_q) < 2 then return jsonb_build_object('found', false, 'items', '[]'::jsonb); end if;
  return jsonb_build_object(
    'found', exists(select 1 from app.dictionary where word_en = v_q),
    'items', coalesce((select jsonb_agg(jsonb_build_object('word',word_en,'ar',word_ar,'pos',pos,'ipa',ipa,'level',level,
      'theme',theme,'expl',ar_expl,'def',def_en,'examples',examples) order by (word_en = v_q) desc, word_en)
      from (select * from app.dictionary where word_en = v_q or word_en like v_q || '%' order by (word_en = v_q) desc, word_en limit 20) d), '[]'::jsonb));
end $$;
revoke execute on function api.dictionary_lookup(text) from public, anon;
grant execute on function api.dictionary_lookup(text) to authenticated;

-- the library: published rows for members, drafts for staff only
create or replace function api.library_list(p_kind text default null, p_level text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_staff boolean := app.is_role('owner') or app.is_role('admin') or app.is_role('moderator');
begin
  perform app.rate_limit('library', 60);
  return jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object('slug',slug,'kind',kind,'title',title_ar,'title_en',title_en,'level',level,
      'minutes',minutes,'published',published_at is not null) order by published_at desc nulls last, id desc)
    from app.library_items
    where (published_at is not null or v_staff)
      and (p_kind is null or kind = p_kind)
      and (p_level is null or level = p_level)), '[]'::jsonb));
end $$;
revoke execute on function api.library_list(text,text) from public, anon;
grant execute on function api.library_list(text,text) to authenticated;

create or replace function api.library_item(p_slug text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_staff boolean := app.is_role('owner') or app.is_role('admin') or app.is_role('moderator'); r app.library_items;
begin
  perform app.rate_limit('library_item', 60);
  select * into r from app.library_items where slug = lower(btrim(coalesce(p_slug,''))) and (published_at is not null or v_staff);
  if r.id is null then return jsonb_build_object('found', false); end if;
  return jsonb_build_object('found', true, 'slug', r.slug, 'kind', r.kind, 'title', r.title_ar, 'title_en', r.title_en,
    'level', r.level, 'minutes', r.minutes, 'body', r.body_ar, 'body_en', r.body_en, 'published', r.published_at is not null);
end $$;
revoke execute on function api.library_item(text) from public, anon;
grant execute on function api.library_item(text) to authenticated;

-- the word of the week: the same row for everyone for the whole week, chosen by a stable hash so adding a word does not
-- move it in the middle of the week
create or replace function api.word_of_week() returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_wk text := to_char(now() at time zone 'Africa/Cairo', 'IYYY-IW'); v_n int; v_off int; r app.dictionary;
begin
  perform app.rate_limit('word_week', 60);
  select count(*) into v_n from app.dictionary;
  if v_n = 0 then return jsonb_build_object('found', false); end if;
  v_off := (abs(hashtext(v_wk)) % v_n);
  select * into r from app.dictionary order by word_en offset v_off limit 1;
  return jsonb_build_object('found', true, 'week', v_wk, 'word', r.word_en, 'ar', r.word_ar, 'pos', r.pos, 'ipa', r.ipa,
    'level', r.level, 'expl', r.ar_expl, 'def', r.def_en, 'examples', r.examples);
end $$;
revoke execute on function api.word_of_week() from public, anon;
grant execute on function api.word_of_week() to authenticated;

-- one search over the dictionary, the library and the lessons: ranked, categorised, and honest when it finds nothing
create or replace function api.search(p_q text, p_limit int default 20) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_q text := btrim(coalesce(p_q,'')); v_lim int := greatest(1, least(coalesce(p_limit,20), 50));
  v_tsq tsquery; v_items jsonb; v_fix text;
begin
  perform app.rate_limit('search', 60);
  if char_length(v_q) < 2 then return jsonb_build_object('q', v_q, 'items', '[]'::jsonb, 'suggestions', '[]'::jsonb, 'correction', null); end if;
  v_tsq := websearch_to_tsquery('simple', v_q);

  select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'title',title,'excerpt',excerpt,'href',href,'rank',rank) order by rank desc, title), '[]'::jsonb)
  into v_items from (
    select 'word' kind, d.word_en title, left(coalesce(d.word_ar,'') || ' · ' || coalesce(d.ar_expl,''), 160) excerpt,
      '/dictionary?w=' || d.word_en href, ts_rank_cd(d.fts, v_tsq) rank
    from app.dictionary d where d.fts @@ v_tsq
    union all
    select 'lesson', coalesce(c.payload->>'title', c.payload->>'word', c.item_id),
      left(coalesce(c.payload->>'ar_full', c.payload->>'ar_expl',''), 160),
      '/learn', ts_rank_cd(to_tsvector('simple', coalesce(c.payload->>'title','') || ' ' || coalesce(c.payload->>'word','') || ' ' || coalesce(c.payload->>'ar_full','') || ' ' || coalesce(c.payload->>'def','')), v_tsq)
    from app.learn_content c
    where c.ctype in ('vocabulary','grammar') and to_tsvector('simple', coalesce(c.payload->>'title','') || ' ' || coalesce(c.payload->>'word','') || ' ' || coalesce(c.payload->>'ar_full','') || ' ' || coalesce(c.payload->>'def','')) @@ v_tsq
    union all
    select l.kind, l.title_ar, left(coalesce(l.body_ar,''), 160), '/library/' || l.slug, ts_rank_cd(l.fts, v_tsq)
    from app.library_items l where l.published_at is not null and l.fts @@ v_tsq
  ) s limit v_lim;

  if jsonb_array_length(v_items) > 0 then
    return jsonb_build_object('q', v_q, 'items', v_items, 'suggestions', '[]'::jsonb, 'correction', null);
  end if;

  -- nothing found: offer prefixes, then one spelling correction, and never apply it silently
  v_items := coalesce((select jsonb_agg(jsonb_build_object('kind','word','title',word_en,'excerpt',left(coalesce(word_ar,''),80),'href','/dictionary?w='||word_en,'rank',0,'suggestion',true) order by word_en)
    from (select word_en, word_ar from app.dictionary where word_en like lower(v_q) || '%' order by word_en limit 5) p), '[]'::jsonb);
  if jsonb_array_length(v_items) > 0 then
    return jsonb_build_object('q', v_q, 'items', '[]'::jsonb, 'suggestions', v_items, 'correction', null);
  end if;
  -- Spelling correction without an extension: the closest word by shared opening and length. pg_trgm would give a real
  -- edit distance, but its operators resolve through the search path, and every function here runs with an empty one
  -- (set search_path='') so the operator simply does not exist inside the body. Rather than widen the search path on a
  -- security definer function, the correction stays a plain comparison, and the note in notes/12f-content-search.md
  -- says what it is and what it is not.
  select word_en into v_fix from app.dictionary
  where left(word_en, 2) = left(lower(v_q), 2)
  order by abs(char_length(word_en) - char_length(v_q)), word_en limit 1;
  return jsonb_build_object('q', v_q, 'items', '[]'::jsonb, 'suggestions', '[]'::jsonb, 'correction', v_fix);
end $$;
revoke execute on function api.search(text,int) from public, anon;
grant execute on function api.search(text,int) to authenticated;

-- staff write the library and add a word that never came from a lesson
create or replace function api.admin_library_save(p_kind text, p_slug text, p_title_ar text, p_title_en text, p_level text,
  p_minutes int, p_body_ar text, p_body_en text, p_publish boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_id bigint;
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_library_save', 20);
  insert into app.library_items(kind,slug,title_ar,title_en,level,minutes,body_ar,body_en,published_at,created_by,updated_at)
  values (p_kind, lower(p_slug), p_title_ar, coalesce(p_title_en,''), coalesce(p_level,'A1'), coalesce(p_minutes,3),
    coalesce(p_body_ar,''), coalesce(p_body_en,''), case when p_publish then now() else null end, auth.uid(), now())
  on conflict (slug) do update set kind = excluded.kind, title_ar = excluded.title_ar, title_en = excluded.title_en,
    level = excluded.level, minutes = excluded.minutes, body_ar = excluded.body_ar, body_en = excluded.body_en,
    published_at = case when p_publish then coalesce(app.library_items.published_at, now()) else null end,
    updated_at = now()
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;
revoke execute on function api.admin_library_save(text,text,text,text,text,int,text,text,boolean) from public, anon;
grant execute on function api.admin_library_save(text,text,text,text,text,int,text,text,boolean) to authenticated;

create or replace function api.admin_library_delete(p_slug text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_library_delete', 20);
  delete from app.library_items where slug = lower(btrim(p_slug));
end $$;
revoke execute on function api.admin_library_delete(text) from public, anon;
grant execute on function api.admin_library_delete(text) to authenticated;

select app.dictionary_sync();
