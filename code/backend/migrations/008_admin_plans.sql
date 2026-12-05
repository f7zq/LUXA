-- 008_admin_plans.sql — the owner edits plan prices and availability from his panel (mockup 33, "الباقات والأسعار").
-- Prices stay the single source of truth in app.plans: the checkout reads them through api.payment_config,
-- so a change here reaches the pay screen with no deploy. Owner + second factor + rate limit, like every admin call.
-- No price is written into any file by this migration; it only adds the way to change them. Idempotent.

create or replace function api.admin_plans() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_plans', 60);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'code',p.code,'name',p.name_ar,'months',p.months,'price',p.price_egp,'segment',p.segment,'active',p.active
    ) order by case p.segment when 'adult' then 0 when 'under18' then 1 else 2 end, p.months, p.price_egp)
    from app.plans p), '[]'::jsonb);
end $$;

-- One call changes the price and/or the availability of one plan. The code cannot be invented: it must exist.
create or replace function api.admin_plan_set(p_code text, p_price int, p_active boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_before app.plans;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_plan_set', 30);
  if p_price is null or p_price < 1 or p_price > 100000 then raise exception 'bad price' using errcode='22023'; end if;
  select * into v_before from app.plans where code=p_code for update;
  if not found then raise exception 'unknown plan' using errcode='22023'; end if;
  update app.plans set price_egp=p_price, active=coalesce(p_active, active) where code=p_code;
  return jsonb_build_object('code',p_code,'price_before',v_before.price_egp,'price_after',p_price,
    'active_before',v_before.active,'active_after',coalesce(p_active, v_before.active));
end $$;

revoke execute on function api.admin_plans() from public, anon;
revoke execute on function api.admin_plan_set(text,int,boolean) from public, anon;
grant execute on function api.admin_plans() to authenticated;
grant execute on function api.admin_plan_set(text,int,boolean) to authenticated;
