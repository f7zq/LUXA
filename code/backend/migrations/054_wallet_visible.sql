-- 054: the wallet number is shown again (owner's decision, 4 Dec 1:29 AM, replacing the 049 hide). The member-facing
-- config carries it so the checkout can print it in full with a copy button. It is still a server setting, still
-- read behind the same limiter, and the owner's own panel keeps using api.admin_pay_config.
create or replace function api.payment_config() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform app.rate_limit('payment_config', 30);
  if app.setting_text('pay_enabled','0') <> '1' then
    return jsonb_build_object('enabled', false);
  end if;
  return jsonb_build_object(
    'enabled', true,
    'wallet', app.setting_text('pay_wallet_number',''),
    'instructions', app.setting_text('pay_instructions_ar',''),
    'support_contact', app.setting_text('support_contact',''),
    'review_hours', app.setting_text('pay_review_hours','24'),
    'keep_days', app.setting_text('receipt_keep_days_after_view','3'),
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('code',p.code,'name',p.name_ar,'name_en',p.name_en,'months',p.months,'price',p.price_egp,'segment',p.segment) order by p.segment, p.months),'[]'::jsonb) from app.plans p where p.active)
  );
end $$;
