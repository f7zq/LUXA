-- 115: phase 12 — a transposition such as "appel" still gets a named correction, and two-letter queries stop
-- producing similarity suggestions that are only noise.
CREATE OR REPLACE FUNCTION api.search(p_q text, p_limit integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  -- A real spelling correction: pg_trgm is installed in public, and every function here runs with an empty search
  -- path, so the similarity function is called by its schema-qualified name and no operator is needed. The best match
  -- above 0.45 is the correction; when nothing clears that bar the closest suggestion above 0.35 takes its place, so a
  -- transposition still gets named. Two-letter queries are left to the prefix step above: with so few trigrams every
  -- short word scores high and the suggestion would be noise.
  if char_length(v_q) >= 3 then
    select d.word_en into v_fix from app.dictionary d
    where greatest(public.similarity(lower(d.word_en), lower(v_q)), public.similarity(coalesce(d.word_ar,''), v_q)) >= 0.45
    order by greatest(public.similarity(lower(d.word_en), lower(v_q)), public.similarity(coalesce(d.word_ar,''), v_q)) desc,
      abs(char_length(d.word_en) - char_length(v_q)), d.word_en limit 1;
    v_items := coalesce((select jsonb_agg(jsonb_build_object('kind','word','title',p.word_en,'excerpt',left(coalesce(p.word_ar,''),80),
        'href','/dictionary?w='||p.word_en,'rank',0,'suggestion',true) order by p.sim desc, p.word_en)
      from (select d.word_en, d.word_ar,
          greatest(public.similarity(lower(d.word_en), lower(v_q)), public.similarity(coalesce(d.word_ar,''), v_q)) sim
        from app.dictionary d
        where greatest(public.similarity(lower(d.word_en), lower(v_q)), public.similarity(coalesce(d.word_ar,''), v_q)) >= 0.3
        order by sim desc, abs(char_length(d.word_en) - char_length(v_q)) limit 5) p), '[]'::jsonb);
    if v_fix is null and jsonb_array_length(v_items) > 0 then
      select p.word_en into v_fix from (select d.word_en,
          greatest(public.similarity(lower(d.word_en), lower(v_q)), public.similarity(coalesce(d.word_ar,''), v_q)) sim
        from app.dictionary d
        where greatest(public.similarity(lower(d.word_en), lower(v_q)), public.similarity(coalesce(d.word_ar,''), v_q)) >= 0.35
        order by sim desc, abs(char_length(d.word_en) - char_length(v_q)) limit 1) p;
    end if;
  end if;
  return jsonb_build_object('q', v_q, 'items', '[]'::jsonb, 'suggestions', coalesce(v_items,'[]'::jsonb), 'correction', v_fix);
end $function$

