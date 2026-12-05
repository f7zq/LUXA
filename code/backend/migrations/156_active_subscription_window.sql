-- 156: a subscription is Premium only inside its actual active window.
-- Future-dated purchases must not unlock benefits before the paid period starts.
create or replace function app.is_premium(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from app.subscriptions s
     where s.user_id=p_user
       and s.plan_code is not null
       and s.started_at <= now()
       and s.expires_at > now()
  )
$$;

-- app.is_supporter delegates to app.is_premium (migration 154), so paid visual entitlements follow the same window.
