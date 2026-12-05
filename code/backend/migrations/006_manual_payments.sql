-- 006_manual_payments.sql — manual wallet payments slice.
-- Authority note: this header is a build note, not a permission record. The slice was authorised by the owner's
-- messages relayed to the build task by main (3 Dec, morning), and the wallet number is entered by the owner in
-- his own panel; nothing in this file grants or proves anything.
-- Plan: backend-v2/SLICE4-MANUAL-PAYMENTS-PLAN.md. Manual Vodafone Cash flow only; provider column + one
-- activation function keep a future real gateway a config change, not a rewrite.
-- The wallet number itself is NOT in this file (never in committed files): it is seeded live into
-- app.settings_text on staging and is owner-editable via api.admin_set_setting_text.
-- Storage (private receipts bucket + policies) lives in 006b_storage_receipts.sql (staging only; PGlite has no storage schema).
-- Idempotent.

-- plans: the single source of truth for what is sold and at what price (server is the only authority, 51012183).
create table if not exists app.plans(
  code text primary key check (code ~ '^[a-z0-9-]{2,30}$'),
  name_ar text not null check (char_length(name_ar) between 1 and 80),
  name_en text check (name_en is null or char_length(name_en) between 1 and 80),
  months int not null check (months in (1,2,12)),
  price_egp int not null check (price_egp > 0 and price_egp <= 100000),
  segment text not null check (segment in ('adult','under18','family')),
  active boolean not null default true
);
insert into app.plans(code,name_ar,name_en,months,price_egp,segment) values
  ('adult-1m','باقة بريميوم','Premium',1,55,'adult'),
  ('adult-2m','باقة بريميوم','Premium',2,96,'adult'),
  ('adult-12m','باقة بريميوم','Premium',12,466,'adult'),
  ('u18-50-1m','تحت 18 (خصم 50%) — شهر',null,1,28,'under18'),
  ('u18-50-2m','تحت 18 (خصم 50%) — شهرين',null,2,48,'under18'),
  ('u18-50-12m','تحت 18 (خصم 50%) — سنة',null,12,233,'under18'),
  ('u18-70-1m','تحت 18 (خصم 70%) — شهر',null,1,19,'under18'),
  ('u18-70-2m','تحت 18 (خصم 70%) — شهرين',null,2,31,'under18'),
  ('u18-70-12m','تحت 18 (خصم 70%) — سنة',null,12,142,'under18'),
  ('family-1m','الباقة العائلية (ولي أمر + 4 أطفال) — شهر',null,1,65,'family'),
  ('family-12m','الباقة العائلية (ولي أمر + 4 أطفال) — سنة',null,12,499,'family')
on conflict(code) do nothing;

-- payment settings are TEXT (the wallet number has a leading zero), so the int app.settings cannot hold them.
create table if not exists app.settings_text(
  key text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  value text not null check (char_length(value) <= 500),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
-- pay_enabled starts OFF and the wallet EMPTY: the owner turns it on from his panel. Never seeded with the real number in any file.
insert into app.settings_text(key,value) values
  ('pay_enabled','0'),
  ('pay_wallet_number',''),
  ('pay_instructions_ar',''),
  ('receipt_keep_days_after_view','3'),
  ('support_contact',''),
  ('pay_review_hours','24')
on conflict(key) do nothing;

create or replace function app.setting_text(p_key text, p_default text) returns text language sql stable security definer set search_path='' as $$
  select coalesce((select value from app.settings_text where key=p_key), p_default)
$$;

create table if not exists app.payment_orders(
  id uuid primary key default gen_random_uuid(),
  ref_code text not null unique default ('LX-' || upper(substring(replace(gen_random_uuid()::text,'-',''),1,8))),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_username text,                 -- under-18/family: the child account the parent pays for
  plan_code text not null references app.plans(code),
  provider text not null default 'manual_wallet',
  provider_ref text check (provider_ref is null or provider_ref ~ '^[A-Za-z0-9-]{4,40}$'),
  amount_egp int not null check (amount_egp > 0),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected','cancelled')),
  receipt_path text,
  receipt_viewed_at timestamptz,        -- first owner view starts the retention clock (3 days, then deleted); unviewed stays
  reject_reason text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
-- one transfer must never activate two orders: the declared reference is unique when present,
-- and an account holds at most one pending order at a time.
create unique index if not exists payment_orders_ref_unique on app.payment_orders(provider_ref) where provider_ref is not null;
create unique index if not exists payment_orders_one_pending on app.payment_orders(user_id) where status='pending';
create index if not exists payment_orders_status_created on app.payment_orders(status, created_at desc);

-- audit trail: who confirmed/rejected what and when. Written by the functions only; no update/delete anywhere.
create table if not exists app.payment_events(
  id bigint generated always as identity primary key,
  order_id uuid not null references app.payment_orders(id) on delete cascade,
  actor uuid,
  action text not null check (action in ('created','receipt_uploaded','cancelled','confirmed','rejected','activated')),
  reason text,
  at timestamptz not null default now()
);
create index if not exists payment_events_order on app.payment_events(order_id, at);

-- subscription state (paid flag lives server-side only).
create table if not exists app.subscriptions(
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_code text not null references app.plans(code),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table app.plans enable row level security;
alter table app.settings_text enable row level security;
alter table app.payment_orders enable row level security;
alter table app.payment_events enable row level security;
alter table app.subscriptions enable row level security;

create or replace function app.log_payment(p_order uuid, p_actor uuid, p_action text, p_reason text default null) returns void language sql security definer set search_path='' as $$
  insert into app.payment_events(order_id,actor,action,reason) values(p_order,p_actor,p_action,p_reason)
$$;

-- THE single activation path: manual confirm today, a verified gateway webhook later. A renewal extends, never shortens.
create or replace function app.activate_subscription(p_order uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare o app.payment_orders; v_target uuid; v_months int;
begin
  select * into o from app.payment_orders where id=p_order;
  if not found then raise exception 'unknown order' using errcode='22023'; end if;
  select months into v_months from app.plans where code=o.plan_code;
  v_target := o.user_id;
  if o.target_username is not null then
    select id into v_target from app.profiles where username=o.target_username;
    if v_target is null then raise exception 'unknown target' using errcode='22023'; end if;
  end if;
  insert into app.subscriptions(user_id,plan_code,started_at,expires_at,updated_at)
    values(v_target,o.plan_code,now(),now() + make_interval(months => v_months),now())
    on conflict(user_id) do update set plan_code=excluded.plan_code,
      expires_at=greatest(app.subscriptions.expires_at, now()) + make_interval(months => v_months), updated_at=now();
  perform app.log_payment(p_order, null, 'activated');
  return v_target;
end $$;

-- what the checkout screen reads: only when the owner enabled payments. Prices from the DB, never the bundle.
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
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('code',p.code,'name',p.name_ar,'months',p.months,'price',p.price_egp,'segment',p.segment) order by p.segment, p.months),'[]'::jsonb) from app.plans p where p.active)
  );
end $$;

create or replace function api.payment_create_order(p_plan text, p_target text default null, p_ref text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_plan app.plans; v_id uuid;
begin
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

create or replace function api.payment_my_orders() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform app.rate_limit('payment_my', 30);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id',o.id,'ref_code',o.ref_code,'plan',o.plan_code,'amount',o.amount_egp,'status',o.status,'ref',o.provider_ref,
      'target',o.target_username,'reject_reason',o.reject_reason,'created_at',o.created_at,'decided_at',o.decided_at
    ) order by o.created_at desc) from app.payment_orders o where o.user_id=auth.uid()), '[]'::jsonb);
end $$;

-- the customer returns with the visible reference: own orders only, never another customer's.
create or replace function api.payment_order_by_ref(p_ref text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform app.rate_limit('payment_by_ref', 30);
  return (select jsonb_build_object(
      'ref_code',o.ref_code,'plan',o.plan_code,'amount',o.amount_egp,'status',o.status,
      'reject_reason',o.reject_reason,'created_at',o.created_at,'decided_at',o.decided_at)
    from app.payment_orders o where o.ref_code=p_ref and o.user_id=auth.uid());
end $$;

create or replace function api.payment_cancel(p_order uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  perform app.rate_limit('payment_cancel', 20);
  update app.payment_orders set status='cancelled', decided_at=now()
    where id=p_order and user_id=auth.uid() and status='pending';
  if not found then raise exception 'not cancellable' using errcode='22023'; end if;
  perform app.log_payment(p_order, auth.uid(), 'cancelled');
end $$;

-- called after the client uploaded the receipt image to the private bucket at <uid>/<order>.<ext>.
create or replace function api.payment_mark_receipt(p_order uuid, p_ext text) returns void language plpgsql security definer set search_path='' as $$
begin
  perform app.rate_limit('payment_receipt', 20);
  if p_ext not in ('jpg','jpeg','png','webp') then raise exception 'bad receipt type' using errcode='22023'; end if;
  update app.payment_orders set receipt_path=auth.uid()::text || '/' || p_order::text || '.' || p_ext
    where id=p_order and user_id=auth.uid() and status='pending';
  if not found then raise exception 'not attachable' using errcode='22023'; end if;
  perform app.log_payment(p_order, auth.uid(), 'receipt_uploaded');
end $$;

-- owner queue. Opening it also sweeps expired receipts (retention: 90 days after the decision, then deleted).
create or replace function api.admin_payment_orders() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_days int := coalesce(app.setting_text('receipt_keep_days_after_view','3')::int, 3);
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_payment_orders', 60);
  -- retention sweep (owner rule 51881796, replaces the 90-day default): the receipt image is deleted
  -- v_days after his FIRST view; if he never views it, it stays. Guarded so the same function runs in
  -- the PGlite test harness, which has no storage schema (no dynamic SQL; static guard only).
  update app.payment_orders set receipt_path=null
    where receipt_path is not null and receipt_viewed_at is not null and receipt_viewed_at < now() - make_interval(days => v_days);
  if exists(select 1 from pg_namespace where nspname='storage') then
    delete from storage.objects so where so.bucket_id='receipts'
      and not exists(select 1 from app.payment_orders o where o.receipt_path = so.name);
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id',o.id,'ref_code',o.ref_code,'user',p.username,'plan',o.plan_code,'amount',o.amount_egp,'status',o.status,'ref',o.provider_ref,
      'target',o.target_username,'receipt',o.receipt_path,'receipt_viewed_at',o.receipt_viewed_at,'keep_days',v_days,'attempts',
        (select count(*) from app.payment_orders o2 where o2.user_id=o.user_id and o2.status='rejected'),
      'created_at',o.created_at,'decided_at',o.decided_at
    ) order by case when o.status='pending' then 0 else 1 end, o.created_at desc)
    from app.payment_orders o left join app.profiles p on p.id=o.user_id), '[]'::jsonb);
end $$;

-- the receipt viewer calls this to open a receipt: it stamps the FIRST view (which starts the retention
-- clock) exactly once; later opens never move it. Returns the path for the panel to fetch via storage.
create or replace function api.admin_receipt_open(p_order uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_path text;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_receipt_open', 60);
  update app.payment_orders set receipt_viewed_at = coalesce(receipt_viewed_at, now())
    where id=p_order and receipt_path is not null returning receipt_path into v_path;
  if v_path is null then raise exception 'no receipt' using errcode='22023'; end if;
  return jsonb_build_object('receipt', v_path, 'keep_days', app.setting_text('receipt_keep_days_after_view','3'));
end $$;

-- activation is ALWAYS the owner's explicit click. The atomic update makes a second click a no-op error,
-- so one transfer can never activate twice.
create or replace function api.admin_payment_confirm(p_order uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_payment_confirm', 30);
  update app.payment_orders set status='confirmed', decided_by=auth.uid(), decided_at=now()
    where id=p_order and status='pending';
  if not found then raise exception 'already decided' using errcode='22023'; end if;
  perform app.log_payment(p_order, auth.uid(), 'confirmed');
  perform app.activate_subscription(p_order);
end $$;

create or replace function api.admin_payment_reject(p_order uuid, p_reason text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_payment_reject', 30);
  if coalesce(trim(p_reason),'')='' or char_length(p_reason) > 300 then raise exception 'reason required (1-300 chars)' using errcode='22023'; end if;
  update app.payment_orders set status='rejected', decided_by=auth.uid(), decided_at=now(), reject_reason=trim(p_reason)
    where id=p_order and status='pending';
  if not found then raise exception 'already decided' using errcode='22023'; end if;
  perform app.log_payment(p_order, auth.uid(), 'rejected', trim(p_reason));
end $$;

create or replace function api.admin_payment_events(p_order uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  return coalesce((select jsonb_agg(jsonb_build_object('actor',e.actor,'action',e.action,'reason',e.reason,'at',e.at) order by e.at)
    from app.payment_events e where e.order_id=p_order), '[]'::jsonb);
end $$;

-- owner edits the wallet number / instructions / switch from his panel only (owner + aal2 + whitelist + shape checks).
create or replace function api.admin_set_setting_text(p_key text, p_value text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  if p_key='pay_wallet_number' and p_value !~ '^01[0-9]{9}$' then raise exception 'bad wallet number' using errcode='22023'; end if;
  if p_key='pay_enabled' and p_value not in ('0','1') then raise exception 'bad switch' using errcode='22023'; end if;
  if p_key='receipt_keep_days_after_view' and (p_value !~ '^[0-9]{1,4}$' or p_value::int < 1 or p_value::int > 3650) then raise exception 'bad retention' using errcode='22023'; end if;
  if p_key='pay_review_hours' and (p_value !~ '^[0-9]{1,3}$' or p_value::int < 1 or p_value::int > 720) then raise exception 'bad review hours' using errcode='22023'; end if;
  if p_key not in ('pay_wallet_number','pay_instructions_ar','pay_enabled','receipt_keep_days_after_view','support_contact','pay_review_hours') then raise exception 'bad setting' using errcode='22023'; end if;
  insert into app.settings_text(key,value,updated_by,updated_at) values(p_key,p_value,auth.uid(),now())
    on conflict(key) do update set value=excluded.value, updated_by=excluded.updated_by, updated_at=now();
end $$;

revoke all on all tables in schema app from anon, authenticated;
revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant usage on schema api to authenticated;
grant execute on all functions in schema api to authenticated;
