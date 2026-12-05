-- 154: one source of truth for every paid-only visual and capability.
-- The old supporter helper looked at an arbitrary active subscription row and could disagree with app.is_premium.
-- Both helpers now use the same server-side active-plan definition.
create or replace function app.is_supporter(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select app.is_premium(p_user)
$$;
