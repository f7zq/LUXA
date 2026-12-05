-- 050_public_pages.sql — the public Contact and Pricing pages the payment provider (XPay) asks for.
-- The owner authorized showing his address "Hegaza Qibli" (Qena, Egypt) and the phone number, and the site's own
-- contact email (not his personal one). The values live in app.settings_text, seeded live, never in this file.
-- Pricing reads the real plans from the server: the same rows the checkout sells, no wallet number anywhere.
-- Idempotent.

insert into app.settings_text(key, value) values
  ('contact_address',''), ('contact_phone',''), ('contact_email','')
on conflict (key) do nothing;

-- The public price list: active plans only, the same names and prices the checkout shows.
create or replace function api.public_plans() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform app.public_rate('public_plans', 120);
  return jsonb_build_object('plans', coalesce((
    select jsonb_agg(jsonb_build_object('code',p.code,'name',p.name_ar,'name_en',p.name_en,
      'months',p.months,'price',p.price_egp,'segment',p.segment)
      order by case p.segment when 'adult' then 0 when 'under18' then 1 else 2 end, p.months, p.price_egp)
    from app.plans p where p.active), '[]'::jsonb));
end $$;

-- The public contact block: address, phone, the site's own email, and the channel the owner already uses for support.
-- Empty values are returned empty and the page simply does not show that row.
create or replace function api.public_contact() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform app.public_rate('public_contact', 120);
  return jsonb_build_object(
    'address', app.setting_text('contact_address',''),
    'phone', app.setting_text('contact_phone',''),
    'email', app.setting_text('contact_email',''),
    'support', app.setting_text('support_contact',''));
end $$;

-- The owner edits the three contact values from his settings panel like the other texts.
create or replace function api.admin_set_site_text(p_key text, p_value text) returns void
language plpgsql security definer set search_path='' as $$
declare v_old text; v_new text := coalesce(p_value,'');
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  if p_key not in ('site_title','site_tagline','founder_bio','support_message','support_contact',
                   'support_enabled','support_period','support_thanks','registration_open',
                   'contact_address','contact_phone','contact_email') then
    raise exception 'bad setting' using errcode='22023';
  end if;
  if p_key = 'support_period' and v_new not in ('once','month','both') then raise exception 'bad period' using errcode='22023'; end if;
  if p_key in ('support_enabled','support_thanks','registration_open') and v_new not in ('0','1') then
    raise exception 'bad switch' using errcode='22023';
  end if;
  if p_key = 'contact_phone' and v_new <> '' and v_new !~ '^\+?[0-9]{8,15}$' then raise exception 'bad phone' using errcode='22023'; end if;
  if p_key = 'contact_email' and v_new <> '' and v_new !~ '^[^@[:space:]]{1,64}@[^@[:space:]]{3,190}\.[A-Za-z]{2,12}$' then raise exception 'bad email' using errcode='22023'; end if;
  if p_key not in ('support_enabled','support_period','support_thanks','registration_open')
     and char_length(v_new) > 500 then raise exception 'too long' using errcode='22023'; end if;
  select value into v_old from app.settings_text where key = p_key;
  insert into app.settings_text(key,value,updated_by,updated_at) values(p_key,v_new,auth.uid(),now())
    on conflict(key) do update set value=excluded.value, updated_by=excluded.updated_by, updated_at=now();
  insert into app.settings_audit(key,old_value,new_value,changed_by) values(p_key,v_old,v_new,auth.uid());
end $$;

-- The settings panel returns the three values with the other texts.
create or replace function api.admin_site_settings() returns jsonb
language plpgsql stable security definer set search_path='' as $$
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
end $$;

revoke execute on function api.public_plans() from public;
revoke execute on function api.public_contact() from public;
grant execute on function api.public_plans() to anon, authenticated;
grant execute on function api.public_contact() to anon, authenticated;
revoke execute on function api.admin_set_site_text(text, text) from public, anon;
revoke execute on function api.admin_site_settings() from public, anon;
grant execute on function api.admin_set_site_text(text, text) to authenticated;
grant execute on function api.admin_site_settings() to authenticated;
