-- 005_freeze_paidonly.sql — owner decision (3 Dec, relayed by main at 2:09): the streak freeze is paid-only.
-- The free weekly freeze is removed everywhere: learn_today no longer auto-grants or auto-records one,
-- so a missed day now breaks the streak. app.streak_freeze_use stays in the schema for the paid phase
-- (the owner grants freeze days from his panel); only an owner-granted day row covers a missed day.
-- Idempotent. Supersedes the weekly-freeze part of 003_learning.sql.

create or replace function api.learn_today() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_done int; v_streak int := 0; v_d date; v_first date;
begin
  select lessons into v_done from app.daily_activity where user_id=auth.uid() and day=v_today;
  v_done := coalesce(v_done,0);
  select min(day) into v_first from app.daily_activity where user_id=auth.uid() and lessons > 0;
  if v_first is not null then
    -- today counts when it has lessons; otherwise the streak counts back from yesterday (today is still open)
    v_d := case when v_done > 0 then v_today else v_today - 1 end;
    while v_d >= v_first loop
      if exists(select 1 from app.daily_activity where user_id=auth.uid() and day=v_d and lessons > 0) then
        v_streak := v_streak + 1; v_d := v_d - 1;
      elsif exists(select 1 from app.streak_freeze_use where user_id=auth.uid() and day=v_d) then
        v_streak := v_streak + 1; v_d := v_d - 1;  -- an owner-granted (paid) freeze covers that day
      else exit;  -- no free weekly freeze anymore: a missed day breaks the streak
      end if;
    end loop;
  end if;
  return jsonb_build_object('goal', app.setting('daily_goal',3), 'done', v_done, 'streak', v_streak);
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant usage on schema api to authenticated;
grant execute on all functions in schema api to authenticated;
