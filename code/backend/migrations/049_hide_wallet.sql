-- 049_hide_wallet.sql — the owner's decision (relayed 4 Dec 12:37 AM): his Vodafone Cash number must not appear
-- anywhere on the site. The masked number and the show-number button on the checkout go away, and the customer is
-- told to ask him for the payment details on WhatsApp or Telegram (stopgap until a gateway such as Paymob).
-- The member-facing config therefore stops carrying the number. The owner's own panel still reads and edits it from
-- an owner-only function: it is his setting, not a customer-facing field.
-- Idempotent.

create or replace function api.payment_config() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform app.rate_limit('payment_config', 30);
  if app.setting_text('pay_enabled','0') <> '1' then
    return jsonb_build_object('enabled', false);
  end if;
  return jsonb_build_object(
    'enabled', true,
    'instructions', app.setting_text('pay_instructions_ar',''),
    'support_contact', app.setting_text('support_contact',''),
    'review_hours', app.setting_text('pay_review_hours','24'),
    'keep_days', app.setting_text('receipt_keep_days_after_view','3'),
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('code',p.code,'name',p.name_ar,'name_en',p.name_en,'months',p.months,'price',p.price_egp,'segment',p.segment) order by p.segment, p.months),'[]'::jsonb) from app.plans p where p.active)
  );
end $$;

-- The owner's panel reads the same settings, including the wallet number, from here. Owner only, second factor.
create or replace function api.admin_pay_config() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_pay_config', 60);
  return jsonb_build_object(
    'enabled', app.setting_text('pay_enabled','0') = '1',
    'wallet', app.setting_text('pay_wallet_number',''),
    'instructions', app.setting_text('pay_instructions_ar',''),
    'support_contact', app.setting_text('support_contact',''),
    'review_hours', app.setting_text('pay_review_hours','24'),
    'keep_days', app.setting_text('receipt_keep_days_after_view','3'));
end $$;

revoke execute on function api.admin_pay_config() from public, anon;
grant execute on function api.admin_pay_config() to authenticated;
