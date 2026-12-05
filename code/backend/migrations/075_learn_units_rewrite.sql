-- api.learn_units, corrected: the aggregate now runs over one plain subquery, so it returns exactly one row (the
-- jsonb array) and nothing is aggregated inside an aggregate. Same rows, same order, same lock rule.
create or replace function api.learn_units(p_level text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if app.level_ord(p_level) > app.level_ord(app.my_level(auth.uid())) then raise exception 'level locked' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('unit', x.unit, 'total', x.total, 'done', coalesce(x.done, 0), 'passed', x.passed) order by x.first), '[]')
    from (
      select u.unit, u.total, u.first, d.done, up.passed_at is not null as passed
      from (select unit, count(*) total, min(path_order) first from app.learn_path where level = p_level group by unit) u
      left join (
        select p.unit, count(*) done
        from app.learn_progress pr
        join app.learn_path p on p.activity_id = pr.activity_id and pr.user_id = auth.uid() and pr.done_at is not null and p.level = p_level
        group by p.unit
      ) d on d.unit = u.unit
      left join app.unit_passed up on up.user_id = auth.uid() and up.level = p_level and up.unit = u.unit
    ) x);
end $$;
