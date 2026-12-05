-- 118: importing the library (phase 12, the advanced board's import half). The owner brings content in from a file
-- instead of one item at a time: a preview that writes nothing, then the same batch written for real.
-- The server decides every rule; the page only reads the file and shows what the server said.

-- One item's columns, checked and normalised. Returns the cleaned row, or the reason it cannot be stored.
create or replace function app.library_row(p_row jsonb)
 returns jsonb
 language plpgsql
 immutable
 set search_path to ''
as $function$
declare v_slug text; v_kind text; v_level text; v_min text; v_title text; v_body text; v_en text;
begin
  v_slug := lower(btrim(coalesce(p_row ->> 'slug', '')));
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,79}$' then return jsonb_build_object('error', 'slug'); end if;
  v_kind := lower(btrim(coalesce(p_row ->> 'kind', 'article')));
  if v_kind not in ('story', 'dialogue', 'article') then return jsonb_build_object('error', 'kind'); end if;
  v_level := upper(btrim(coalesce(p_row ->> 'level', 'A1')));
  if v_level not in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2') then return jsonb_build_object('error', 'level'); end if;
  v_min := btrim(coalesce(p_row ->> 'minutes', ''));
  if v_min = '' then v_min := '3'; end if;
  if v_min !~ '^[0-9]{1,3}$' or v_min::int < 1 or v_min::int > 120 then return jsonb_build_object('error', 'minutes'); end if;
  v_title := btrim(coalesce(p_row ->> 'title_ar', ''));
  if length(v_title) < 2 or length(v_title) > 200 then return jsonb_build_object('error', 'title'); end if;
  v_body := coalesce(p_row ->> 'body_ar', '');
  if length(v_body) > 20000 then return jsonb_build_object('error', 'body'); end if;
  v_en := btrim(coalesce(p_row ->> 'title_en', ''));
  return jsonb_build_object('ok', true, 'slug', v_slug, 'kind', v_kind, 'level', v_level, 'minutes', v_min::int,
    'title_ar', v_title, 'title_en', left(v_en, 200), 'body_ar', v_body, 'body_en', left(coalesce(p_row ->> 'body_en', ''), 20000),
    'published', coalesce(p_row ->> 'published', '1') !~ '^(0|false|no|)$');
end $function$;

create or replace function api.admin_import_library(p_rows jsonb, p_dry boolean default true)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare r jsonb; c jsonb; v_n int; v_created int := 0; v_updated int := 0; v_errors jsonb := '[]'::jsonb; v_i int := 0;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_import_library', 10);
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then raise exception 'rows must be an array' using errcode='22023'; end if;
  v_n := jsonb_array_length(p_rows);
  if v_n = 0 or v_n > 500 then raise exception 'a batch carries between 1 and 500 rows' using errcode='22023'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_i := v_i + 1;
    c := app.library_row(r);
    if c ? 'error' then
      v_errors := v_errors || jsonb_build_object('row', v_i, 'code', c ->> 'error');
      continue;
    end if;
    if exists(select 1 from app.library_items i where i.slug = c ->> 'slug') then
      v_updated := v_updated + 1;
    else
      v_created := v_created + 1;
    end if;
    if not coalesce(p_dry, true) then
      insert into app.library_items(kind, slug, title_ar, title_en, level, minutes, body_ar, body_en, published_at, created_by, updated_at)
      values (c ->> 'kind', c ->> 'slug', c ->> 'title_ar', c ->> 'title_en', c ->> 'level', (c ->> 'minutes')::int,
        c ->> 'body_ar', c ->> 'body_en', case when (c ->> 'published')::boolean then now() else null end, auth.uid(), now())
      on conflict (slug) do update set kind = excluded.kind, title_ar = excluded.title_ar, title_en = excluded.title_en,
        level = excluded.level, minutes = excluded.minutes, body_ar = excluded.body_ar, body_en = excluded.body_en,
        published_at = case when (c ->> 'published')::boolean then coalesce(app.library_items.published_at, now()) else null end,
        updated_at = now();
    end if;
  end loop;
  return jsonb_build_object('dry', coalesce(p_dry, true), 'rows', v_n, 'created', v_created, 'updated', v_updated,
    'failed', jsonb_array_length(v_errors), 'errors', v_errors);
end $function$;

-- One field of a CSV line: quoted only when it has to be, with a quote doubled inside.
create or replace function app.csv_field(p_text text)
 returns text
 language plpgsql
 immutable
 set search_path to ''
as $function$
declare v text := coalesce(p_text, '');
begin
  if v ~ '[",\n\r]' then return '"' || replace(v, '"', '""') || '"'; end if;
  return v;
end $function$;


-- The same columns back out, so the file the owner downloads is the file he can edit and bring back.
create or replace function api.admin_export_library()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_csv text;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_export_library', 10);
  select string_agg(line, E'\n' order by ord) into v_csv from (
    select 0 as ord, 'slug,kind,title_ar,title_en,level,minutes,published,body_ar,body_en' as line
    union all
    select row_number() over (order by i.slug) as ord,
      app.csv_field(i.slug) || ',' || app.csv_field(i.kind) || ',' || app.csv_field(i.title_ar) || ',' ||
      app.csv_field(coalesce(i.title_en, '')) || ',' || app.csv_field(coalesce(i.level, '')) || ',' ||
      coalesce(i.minutes, 3)::text || ',' || case when i.published_at is null then '0' else '1' end || ',' ||
      app.csv_field(coalesce(i.body_ar, '')) || ',' || app.csv_field(coalesce(i.body_en, ''))
      from app.library_items i
  ) q;
  return jsonb_build_object('rows', (select count(*) from app.library_items), 'csv', coalesce(v_csv, ''));
end $function$;

revoke all on function api.admin_import_library(jsonb, boolean) from public;
revoke all on function api.admin_export_library() from public;
grant execute on function api.admin_import_library(jsonb, boolean) to authenticated;
grant execute on function api.admin_export_library() to authenticated;
