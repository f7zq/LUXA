-- The roadmap was dead for every level: api.learn_units ordered its rows by min(u.first) inside jsonb_agg, and
-- Postgres refuses an aggregate inside an aggregate (42803), so the page showed its error state and the retry never
-- helped. The order key is now a plain column of the grouped subquery. Same rule, same rows, same order.
create or replace function api.learn_units(p_level text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if app.level_ord(p_level) > app.level_ord(app.my_level(auth.uid())) then raise exception 'level locked' using errcode='42501'; end if;
  -- the order key has to come from the grouped row: min(u.first) inside jsonb_agg's ORDER BY was an aggregate inside
  -- an aggregate, which Postgres refuses (42803), so the roadmap answered an error for every level.
  return (select coalesce(jsonb_agg(jsonb_build_object('unit', u.unit, 'total', u.total, 'done', coalesce(d.done,0), 'passed', up.passed_at is not null) order by u.first),'[]')
    from (select unit, count(*) total, min(path_order) first from app.learn_path where level=p_level group by unit) u
    left join (select p.unit, count(*) done from app.learn_progress pr join app.learn_path p on p.activity_id=pr.activity_id and pr.user_id=auth.uid() and pr.done_at is not null and p.level=p_level group by p.unit) d on d.unit=u.unit
    left join app.unit_passed up on up.user_id=auth.uid() and up.level=p_level and up.unit=u.unit
    group by u.unit, u.total, u.first, d.done, up.passed_at);
end $$;
