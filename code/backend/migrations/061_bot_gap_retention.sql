-- 061: the gap queue said a question is "deleted after the keep window", and the sweep only flipped its status: the
-- question text stayed in the table forever. It is now removed for real once the window passes, answered or not, so the
-- anonymous queue is also a short-lived one. A gap the owner is still working on is inside the window by definition.
create or replace function api.admin_bot_gaps() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_gaps', 60);
  delete from app.bot_gaps where expires_at < now();
  return coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'question',g.question,'age_band',g.age_band,
      'times',g.times,'asked_at',g.asked_at,'expires_at',g.expires_at,'draft',g.draft,
      'days_left',greatest(0,ceil(extract(epoch from (g.expires_at-now()))/86400)::int)) order by g.asked_at desc)
    from (select * from app.bot_gaps where status='new' order by asked_at desc limit 100) g),'[]'::jsonb);
end $$;
