-- 119: the page editor's first half (phase 12): a banner the owner writes, and the site's accent colour.
-- Both live in the same settings table the rest of the owner's texts use, both are audited per key, and both are
-- read by every visitor through one small public call. A closed list of accents keeps the site inside its palette.

create or replace function api.admin_banner()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_banner', 40);
  return jsonb_build_object(
    'title_ar', app.setting_text('banner_title_ar', ''),
    'title_en', app.setting_text('banner_title_en', ''),
    'body_ar', app.setting_text('banner_body_ar', ''),
    'body_en', app.setting_text('banner_body_en', ''),
    'href', app.setting_text('banner_href', ''),
    'active', app.setting_text('banner_active', '0') = '1',
    'from', app.setting_text('banner_from', ''),
    'to', app.setting_text('banner_to', ''),
    'accent', app.setting_text('accent', 'gold'));
end $function$;

create or replace function api.admin_set_banner(p_banner jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_key text; v_new text; v_old text;
        v_title text := btrim(coalesce(p_banner ->> 'title_ar', ''));
        v_title_en text := btrim(coalesce(p_banner ->> 'title_en', ''));
        v_body text := btrim(coalesce(p_banner ->> 'body_ar', ''));
        v_body_en text := btrim(coalesce(p_banner ->> 'body_en', ''));
        v_href text := btrim(coalesce(p_banner ->> 'href', ''));
        v_active text := case when coalesce((p_banner ->> 'active')::boolean, false) then '1' else '0' end;
        v_from text := btrim(coalesce(p_banner ->> 'from', ''));
        v_to text := btrim(coalesce(p_banner ->> 'to', ''));
        v_accent text := btrim(coalesce(p_banner ->> 'accent', 'gold'));
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_set_banner', 20);
  if char_length(v_title) < 2 or char_length(v_title) > 120 then raise exception 'bad banner title' using errcode='22023'; end if;
  if char_length(v_title_en) > 120 or char_length(v_body) > 300 or char_length(v_body_en) > 300 then
    raise exception 'banner text too long' using errcode='22023';
  end if;
  if v_href <> '' and v_href !~ '^/[A-Za-z0-9/_-]{0,60}$' then raise exception 'bad banner link' using errcode='22023'; end if;
  if v_from <> '' and v_from !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'bad banner start' using errcode='22023'; end if;
  if v_to <> '' and v_to !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'bad banner end' using errcode='22023'; end if;
  if v_from <> '' and v_to <> '' and v_to::date < v_from::date then raise exception 'banner ends before it starts' using errcode='22023'; end if;
  if v_accent not in ('gold', 'navy', 'green', 'rose') then raise exception 'bad accent' using errcode='22023'; end if;

  for v_key, v_new in select * from (values
      ('banner_title_ar', v_title), ('banner_title_en', v_title_en), ('banner_body_ar', v_body),
      ('banner_body_en', v_body_en), ('banner_href', v_href), ('banner_active', v_active),
      ('banner_from', v_from), ('banner_to', v_to), ('accent', v_accent)) as t(k, v) loop
    select value into v_old from app.settings_text where key = v_key;
    insert into app.settings_text(key, value, updated_by, updated_at) values (v_key, v_new, auth.uid(), now())
      on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
    if v_old is distinct from v_new then
      insert into app.settings_audit(key, old_value, new_value, changed_by) values (v_key, v_old, v_new, auth.uid());
    end if;
  end loop;
end $function$;

-- What every visitor reads: the accent, and the banner only while it is switched on and inside its dates.
create or replace function api.site_skin()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_on boolean; v_from date; v_to date; v_banner jsonb := null;
begin
  perform app.public_rate('site_skin', 240);
  v_on := app.setting_text('banner_active', '0') = '1';
  v_from := nullif(app.setting_text('banner_from', ''), '')::date;
  v_to := nullif(app.setting_text('banner_to', ''), '')::date;
  if v_on and app.setting_text('banner_title_ar', '') <> ''
     and (v_from is null or current_date >= v_from) and (v_to is null or current_date <= v_to) then
    v_banner := jsonb_build_object(
      'title_ar', app.setting_text('banner_title_ar', ''),
      'title_en', app.setting_text('banner_title_en', ''),
      'body_ar', app.setting_text('banner_body_ar', ''),
      'body_en', app.setting_text('banner_body_en', ''),
      'href', app.setting_text('banner_href', ''));
  end if;
  return jsonb_build_object(
    'accent', case when app.setting_text('accent', 'gold') in ('gold', 'navy', 'green', 'rose')
                   then app.setting_text('accent', 'gold') else 'gold' end,
    'banner', v_banner);
end $function$;

revoke all on function api.admin_banner() from public;
revoke all on function api.admin_set_banner(jsonb) from public;
revoke all on function api.site_skin() from public;
grant execute on function api.admin_banner() to authenticated;
grant execute on function api.admin_set_banner(jsonb) to authenticated;
grant execute on function api.site_skin() to anon, authenticated;
