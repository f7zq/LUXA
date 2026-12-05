-- 121: the fixed pages' own text (phase 12, page editor). The owner can replace what the privacy and terms pages say
-- with his own words; leaving the field empty keeps the built-in text, so the page can never end up blank.
-- The public read carries one page at a time, so the home page does not pay for text it never shows.

create or replace function api.admin_pages()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_pages', 40);
  return jsonb_build_object(
    'privacy', app.setting_text('page_privacy_body', ''),
    'terms', app.setting_text('page_terms_body', ''));
end $function$;

create or replace function api.admin_set_page(p_kind text, p_body text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_key text; v_old text; v_new text := btrim(coalesce(p_body, ''));
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_set_page', 20);
  if p_kind not in ('privacy', 'terms') then raise exception 'bad page' using errcode='22023'; end if;
  if char_length(v_new) > 8000 then raise exception 'page too long' using errcode='22023'; end if;
  v_key := 'page_' || p_kind || '_body';
  select value into v_old from app.settings_text where key = v_key;
  insert into app.settings_text(key, value, updated_by, updated_at) values (v_key, v_new, auth.uid(), now())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  insert into app.settings_audit(key, old_value, new_value, changed_by) values (v_key, v_old, v_new, auth.uid());
end $function$;

create or replace function api.public_page(p_kind text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  perform app.public_rate('public_page', 240);
  if p_kind not in ('privacy', 'terms') then raise exception 'bad page' using errcode='22023'; end if;
  return jsonb_build_object('body', app.setting_text('page_' || p_kind || '_body', ''));
end $function$;

revoke all on function api.admin_pages() from public;
revoke all on function api.admin_set_page(text, text) from public;
revoke all on function api.public_page(text) from public;
grant execute on function api.admin_pages() to authenticated;
grant execute on function api.admin_set_page(text, text) to authenticated;
grant execute on function api.public_page(text) to anon, authenticated;
