-- 044_kids_payment.sql — the owner's rule (relayed 4 Dec 12:26 AM): a kids-mode account never starts a payment or a
-- support intent itself, and the parent pays from his own account. At confirm time the owner chooses which package
-- the paid account lands on, including a kids package or premium for a child account.
-- Idempotent.

-- 0) the old one-argument shapes go away, so a one-argument call is not ambiguous
drop function if exists api.admin_payment_confirm(uuid);
drop function if exists app.activate_subscription(uuid);

-- 1) a kids-mode account cannot start either flow
create or replace function app.refuse_kids_payer() returns void language plpgsql stable security definer set search_path='' as $$
begin
  if exists (select 1 from app.profiles p where p.id = auth.uid() and p.kids_mode) then
    raise exception 'a kids account cannot pay: a parent pays from his own account' using errcode='42501';
  end if;
end $$;

-- 2) confirm takes the package the owner picked, and it lands on the paid account (the child when a target is named)
create or replace function app.activate_subscription(p_order uuid, p_plan text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare o app.payment_orders; v_target uuid; v_months int; v_plan text;
begin
  select * into o from app.payment_orders where id=p_order;
  if not found then raise exception 'unknown order' using errcode='22023'; end if;
  v_plan := coalesce(nullif(btrim(p_plan), ''), o.plan_code);
  select months into v_months from app.plans where code = v_plan and active;
  if v_months is null then raise exception 'unknown plan' using errcode='22023'; end if;
  v_target := o.user_id;
  if o.target_username is not null then
    select id into v_target from app.profiles where username = o.target_username;
    if v_target is null then raise exception 'unknown target' using errcode='22023'; end if;
  end if;
  insert into app.subscriptions(user_id,plan_code,started_at,expires_at,updated_at)
    values(v_target, v_plan, now(), now() + make_interval(months => v_months), now())
    on conflict(user_id) do update set plan_code = excluded.plan_code,
      expires_at = greatest(app.subscriptions.expires_at, now()) + make_interval(months => v_months), updated_at = now();
  perform app.log_payment(p_order, null, 'activated', v_plan);
  return v_target;
end $$;

create or replace function api.admin_payment_confirm(p_order uuid, p_plan text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_target uuid; v_plan text;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_payment_confirm', 30);
  if p_plan is not null and not exists (select 1 from app.plans where code = btrim(p_plan) and active) then
    raise exception 'unknown plan' using errcode='22023';
  end if;
  update app.payment_orders set status='confirmed', decided_by=auth.uid(), decided_at=now()
    where id=p_order and status='pending';
  if not found then raise exception 'already decided' using errcode='22023'; end if;
  perform app.log_payment(p_order, auth.uid(), 'confirmed');
  v_target := app.activate_subscription(p_order, p_plan);
  select plan_code into v_plan from app.subscriptions where user_id = v_target;
  return jsonb_build_object('activated_for', v_target, 'plan', v_plan,
    'expires_at', (select expires_at from app.subscriptions where user_id = v_target));
end $$;

-- 3) the two entry points refuse a kids-mode payer before anything else happens
create or replace function api.payment_create_order(p_plan text, p_target text default null, p_ref text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_plan app.plans; v_id uuid;
begin
  perform app.refuse_kids_payer();
  perform app.rate_limit('payment_create', 10);
  if app.setting_text('pay_enabled','0') <> '1' then raise exception 'payments disabled' using errcode='22023'; end if;
  select * into v_plan from app.plans where code=p_plan and active;
  if not found then raise exception 'unknown plan' using errcode='22023'; end if;
  if p_target is not null and not exists(select 1 from app.profiles where username=p_target) then
    raise exception 'unknown target' using errcode='22023';
  end if;
  if p_target is not null and v_plan.segment = 'adult' then raise exception 'adult plans are for the payer account' using errcode='22023'; end if;
  insert into app.payment_orders(user_id,target_username,plan_code,provider_ref,amount_egp)
    values(auth.uid(),p_target,p_plan,nullif(p_ref,''),v_plan.price_egp) returning id into v_id;
  perform app.log_payment(v_id, auth.uid(), 'created');
  return jsonb_build_object('order', v_id, 'ref', (select ref_code from app.payment_orders where id=v_id), 'amount', v_plan.price_egp);
end $$;

create or replace function api.support_intent(p_amount int, p_period text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_row app.support_intents; v_allowed int[];
begin
  perform app.require_active();
  perform app.refuse_kids_payer();
  if app.setting_text('support_enabled','0') <> '1' then raise exception 'support closed' using errcode='42501'; end if;
  perform app.rate_limit('support', 10);
  if p_period is null or p_period not in ('once','month') then raise exception 'bad period' using errcode='22023'; end if;
  if app.setting_text('support_period','once') <> 'both' and p_period <> app.setting_text('support_period','once') then
    raise exception 'bad period' using errcode='22023';
  end if;
  select coalesce(array_agg(v),'{}') into v_allowed from (values (app.setting('support_amount_low',0)),
    (app.setting('support_amount_mid',0)),(app.setting('support_amount_high',0))) t(v) where v > 0;
  if p_amount is null or not (p_amount = any(v_allowed)) then raise exception 'bad amount' using errcode='22023'; end if;
  insert into app.support_intents(user_id, amount, period) values(auth.uid(), p_amount, p_period) returning * into v_row;
  return jsonb_build_object('ref', v_row.ref_code, 'amount', v_row.amount, 'period', v_row.period, 'status', v_row.status);
end $$;
