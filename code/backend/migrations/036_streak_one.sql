-- 036_streak_one.sql — one streak calculation for the whole site.
-- The freeze-aware app.streak_of(p_user, p_consume) (014) is the single implementation: it counts back from today,
-- keeps counting over a day a freeze covered, and stops at the first missed day of a week whose freeze is spent.
-- The older one-argument version (018) counted straight calendar days and ignored the freeze, so the points page,
-- the medals, the weekly report and the badges could read one day less than the learning home showed for the same
-- member. That version is now only a read-only wrapper over the same code, so every reader gets the same number.
-- Members who had already spent a freeze get their badges checked once, because a badge they had earned under the
-- old count may never have been handed to them. Idempotent.

create or replace function app.streak_of(p_user uuid) returns int
language sql stable security definer set search_path='' as $$
  select app.streak_of(p_user, false)
$$;

comment on function app.streak_of(uuid) is 'Read-only streak. Thin wrapper over app.streak_of(uuid,boolean): never spends a freeze.';
comment on function app.streak_of(uuid,boolean) is 'The one streak calculation: freeze-aware; p_consume lets the learning home spend this week''s freeze.';

-- A freeze already spent changed what the old count said. Hand over any streak badge that is now earned.
do $$
declare r record;
begin
  for r in select distinct user_id from app.streak_freeze_use loop
    perform app.check_badges(r.user_id);
  end loop;
end $$;
