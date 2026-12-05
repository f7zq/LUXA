-- 011_plan_names.sql — the adult plans get the name people actually use: "باقة بريميوم" / "Premium".
-- The owner delegated the wording ("زي ما ناس بتسميها"); main picked it. Only names change: no price, code,
-- duration or segment. The duration is no longer part of the name: every screen shows it next to the name the
-- same way the plan rows do. name_en is added so the English interface can say "Premium"; plans without an
-- English name keep showing their Arabic name, which is what the site does today.
-- Idempotent.

alter table app.plans add column if not exists name_en text check (name_en is null or char_length(name_en) between 1 and 80);

update app.plans set name_ar = 'باقة بريميوم', name_en = 'Premium' where code like 'adult-%';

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

create or replace function api.admin_plans() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_plans', 60);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'code',p.code,'name',p.name_ar,'name_en',p.name_en,'months',p.months,'price',p.price_egp,'segment',p.segment,'active',p.active
    ) order by case p.segment when 'adult' then 0 when 'under18' then 1 else 2 end, p.months, p.price_egp)
    from app.plans p), '[]'::jsonb);
end $$;
