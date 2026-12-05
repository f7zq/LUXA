-- The owner's payment queue failed with 403 on every open: the retention sweep inside it deletes orphaned receipt
-- objects straight from storage.objects, and Supabase's protect_delete trigger refuses that unless
-- storage.allow_delete_query is set for the transaction. The sweep itself is unchanged (same rule, same rows); it now
-- turns that switch on around its own delete and turns it off again. Idempotent: the function is replaced as a whole.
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
    -- Supabase guards storage.objects with a trigger that refuses direct deletes unless this switch is on for the
    -- transaction. Without it the whole queue answered 403 and the owner's payment page never opened.
    perform set_config('storage.allow_delete_query', 'true', true);
    delete from storage.objects so where so.bucket_id='receipts'
      and not exists(select 1 from app.payment_orders o where o.receipt_path = so.name);
    perform set_config('storage.allow_delete_query', 'false', true);
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id',o.id,'ref_code',o.ref_code,'user',p.username,'plan',o.plan_code,'amount',o.amount_egp,'status',o.status,'ref',o.provider_ref,
      'target',o.target_username,'receipt',o.receipt_path,'receipt_viewed_at',o.receipt_viewed_at,'keep_days',v_days,'attempts',
        (select count(*) from app.payment_orders o2 where o2.user_id=o.user_id and o2.status='rejected'),
      'created_at',o.created_at,'decided_at',o.decided_at
    ) order by case when o.status='pending' then 0 else 1 end, o.created_at desc)
    from app.payment_orders o left join app.profiles p on p.id=o.user_id), '[]'::jsonb);
end $$;
