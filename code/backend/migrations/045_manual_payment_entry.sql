-- 045_manual_payment_entry.sql — the owner's rule (relayed 4 Dec 12:27 AM): the owner records a manual Vodafone Cash
-- transfer himself from the payment panel. He finds the account (child or adult) by name or email, picks the package
-- and the duration comes from that package, writes the transfer reference, and confirms. No parent account is needed
-- and the child never starts a payment.
-- Idempotent.

-- Find the account to credit. Owner and admin, with the second factor. Matches the name, the username, or the email.
create or replace function api.admin_find_user(p_q text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_find_user', 120);
  if p_q is null or char_length(btrim(p_q)) < 2 then raise exception 'search too short' using errcode='22023'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'username', p.username, 'name', p.display_name, 'kids', p.kids_mode,
      'plan', s.plan_code, 'expires_at', s.expires_at, 'expired', s.expires_at <= now())
      order by p.username)
    from app.profiles p
    left join app.subscriptions s on s.user_id = p.id
    left join auth.users u on u.id = p.id
    where p.completed
      and (p.username ilike '%'||btrim(p_q)||'%' or p.display_name ilike '%'||btrim(p_q)||'%' or u.email ilike '%'||btrim(p_q)||'%')
    limit 10), '[]'::jsonb);
end $$;

-- Record the transfer and activate it in one step. The package decides the duration, and it lands on the account named.
create or replace function api.admin_payment_manual(p_user uuid, p_plan text, p_ref text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_plan app.plans; v_order uuid; v_username text; v_kids boolean; v_ref text := nullif(btrim(coalesce(p_ref,'')), '');
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_payment_manual', 30);
  select * into v_plan from app.plans where code = btrim(coalesce(p_plan,'')) and active;
  if not found then raise exception 'unknown plan' using errcode='22023'; end if;
  select username, kids_mode into v_username, v_kids from app.profiles where id = p_user and completed;
  if v_username is null then raise exception 'unknown account' using errcode='22023'; end if;
  if v_ref is not null and exists (select 1 from app.payment_orders where provider_ref = v_ref) then
    raise exception 'this reference is already used' using errcode='23505';
  end if;
  insert into app.payment_orders(user_id, plan_code, provider_ref, amount_egp, status, decided_by, decided_at)
    values(p_user, v_plan.code, v_ref, v_plan.price_egp, 'confirmed', auth.uid(), now()) returning id into v_order;
  perform app.log_payment(v_order, auth.uid(), 'created', nullif(btrim(coalesce(p_note,'')), ''));
  perform app.log_payment(v_order, auth.uid(), 'confirmed', 'recorded by the owner from the panel');
  perform app.activate_subscription(v_order, v_plan.code);
  return jsonb_build_object('order', v_order, 'ref_code', (select ref_code from app.payment_orders where id = v_order),
    'for', v_username, 'kids', v_kids, 'plan', v_plan.code, 'months', v_plan.months, 'price', v_plan.price_egp,
    'expires_at', (select expires_at from app.subscriptions where user_id = p_user));
end $$;

revoke execute on function api.admin_find_user(text) from public, anon;
revoke execute on function api.admin_payment_manual(uuid,text,text,text) from public, anon;
grant execute on function api.admin_find_user(text) to authenticated;
grant execute on function api.admin_payment_manual(uuid,text,text,text) to authenticated;
