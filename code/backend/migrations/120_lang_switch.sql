-- 120: the languages switch (phase 12, page editor). The owner turns English on or off; the site hides the English
-- option when it is off, and a browser that had English chosen falls back to Arabic. Arabic is always on.
-- The owner's text writer gains the key, the editor's read returns it, and the public skin carries it.

create or replace function api.admin_set_site_text(p_key text, p_value text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path to ''
AS $function$
declare v_old text; v_new text := coalesce(p_value,'');
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  if p_key not in ('site_title','site_tagline','founder_bio','support_message','support_contact',
                   'support_enabled','support_period','support_thanks','registration_open',
                   'contact_address','contact_phone','contact_email','lang_enabled') then
    raise exception 'bad setting' using errcode='22023';
  end if;
  if p_key = 'support_period' and v_new not in ('once','month','both') then raise exception 'bad period' using errcode='22023'; end if;
  if p_key in ('support_enabled','support_thanks','registration_open','lang_enabled') and v_new not in ('0','1') then
    raise exception 'bad switch' using errcode='22023';
  end if;
  if p_key = 'contact_phone' and v_new <> '' and v_new !~ '^\+?[0-9]{8,15}$' then raise exception 'bad phone' using errcode='22023'; end if;
  if p_key = 'contact_email' and v_new <> '' and v_new !~ '^[^@[:space:]]{1,64}@[^@[:space:]]{3,190}\.[A-Za-z]{2,12}$' then raise exception 'bad email' using errcode='22023'; end if;
  if p_key not in ('support_enabled','support_period','support_thanks','registration_open','lang_enabled')
     and char_length(v_new) > 500 then raise exception 'too long' using errcode='22023'; end if;
  select value into v_old from app.settings_text where key = p_key;
  insert into app.settings_text(key,value,updated_by,updated_at) values(p_key,v_new,auth.uid(),now())
    on conflict(key) do update set value=excluded.value, updated_by=excluded.updated_by, updated_at=now();
  insert into app.settings_audit(key,old_value,new_value,changed_by) values(p_key,v_old,v_new,auth.uid());
end $function$;

create or replace function api.admin_site_settings()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path to ''
AS $function$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  return jsonb_build_object(
    'texts', jsonb_build_object(
      'site_title', app.setting_text('site_title','LUXA'),
      'site_tagline', app.setting_text('site_tagline',''),
      'founder_bio', app.setting_text('founder_bio',''),
      'support_message', app.setting_text('support_message',''),
      'support_contact', app.setting_text('support_contact',''),
      'contact_address', app.setting_text('contact_address',''),
      'contact_phone', app.setting_text('contact_phone',''),
      'contact_email', app.setting_text('contact_email','')),
    'switches', jsonb_build_object(
      'support_enabled', app.setting_text('support_enabled','0') = '1',
      'support_period', app.setting_text('support_period','once'),
      'support_thanks', app.setting_text('support_thanks','0') = '1',
      'registration_open', app.setting_text('registration_open','1') = '1',
      'lang_enabled', app.setting_text('lang_enabled','1') = '1',
      'bot_enabled', app.setting_text('bot_enabled','0') = '1',
      'pay_enabled', app.setting_text('pay_enabled','0') = '1'),
    'numbers', jsonb_build_object(
      'support_amount_low', app.setting('support_amount_low',0),
      'support_amount_mid', app.setting('support_amount_mid',0),
      'support_amount_high', app.setting('support_amount_high',0),
      'support_free_min', app.setting('support_free_min',0),
      'support_free_max', app.setting('support_free_max',0),
      'ad_free_days', app.setting('ad_free_days',0)),
    'audit', coalesce((select jsonb_agg(a) from (
        select jsonb_build_object('key', s.key, 'old', s.old_value, 'new', s.new_value, 'at', s.changed_at) a
        from app.settings_audit s order by s.changed_at desc limit 30) x), '[]'::jsonb));
end $function$;

create or replace function api.site_skin()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path to ''
AS $function$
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
    'lang_enabled', app.setting_text('lang_enabled', '1') = '1',
    'banner', v_banner);
end $function$;
