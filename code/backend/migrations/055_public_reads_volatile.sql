-- 055: the two public reads write on every call (app.public_rate deletes the old hits), so they cannot be STABLE.
-- PostgREST runs a stable function in a read-only transaction, which made both of them fail with
-- "cannot execute DELETE in a read-only transaction" the moment the preview called them through the real API.
-- The bodies are unchanged from 050; only the volatility is.
create or replace function api.public_plans() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform app.public_rate('public_plans', 120);
  return jsonb_build_object('plans', coalesce((
    select jsonb_agg(jsonb_build_object('code',p.code,'name',p.name_ar,'name_en',p.name_en,
      'months',p.months,'price',p.price_egp,'segment',p.segment)
      order by case p.segment when 'adult' then 0 when 'under18' then 1 else 2 end, p.months, p.price_egp)
    from app.plans p where p.active), '[]'::jsonb));
end $$;

create or replace function api.public_contact() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform app.public_rate('public_contact', 120);
  return jsonb_build_object(
    'address', app.setting_text('contact_address',''),
    'phone', app.setting_text('contact_phone',''),
    'email', app.setting_text('contact_email',''),
    'support', app.setting_text('support_contact',''));
end $$;

revoke execute on function api.public_plans() from public;
revoke execute on function api.public_contact() from public;
grant execute on function api.public_plans() to anon, authenticated;
grant execute on function api.public_contact() to anon, authenticated;
