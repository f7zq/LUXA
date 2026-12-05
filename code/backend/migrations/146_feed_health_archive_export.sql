-- 146: the two staff pieces phase 8 still lacked — a feed health panel and an archive export.
-- Health reads only what the feed and moderation already record: what was posted, what was reported, what waits for a
-- human, what was removed, and what nobody answered. The archive CSV sits next to the archive it exports (moderators
-- already read and restore from it), and it writes its fields through the same app.csv_field the library export uses.

create or replace function api.admin_feed_health() returns jsonb
language plpgsql volatile security definer set search_path='' as $fn$
declare v7 timestamptz := now() - interval '7 days';
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_feed_health', 30);
  return jsonb_build_object(
    'posts_24h', (select count(*) from app.posts where deleted_at is null and created_at > now() - interval '1 day'),
    'posts_7d', (select count(*) from app.posts where deleted_at is null and created_at > v7),
    'comments_7d', (select count(*) from app.comments where created_at > v7),
    'authors_7d', (select count(distinct author) from app.posts where deleted_at is null and created_at > v7),
    'pending_review', (select count(*) from app.posts where review_state = 'pending' and deleted_at is null),
    'reports_open', (select count(*) from app.reports where status <> 'closed'),
    'reports_7d', (select count(*) from app.reports where created_at > v7),
    'reports_closed_7d', (select count(*) from app.reports where status = 'closed' and decided_at > v7),
    'avg_close_hours', (select round(coalesce(avg(extract(epoch from (decided_at - created_at))) / 3600.0, 0)::numeric, 1)
                          from app.reports where status = 'closed' and decided_at > v7),
    'removed_7d', (select count(*) from app.mod_archive where removed_at > v7),
    'archive_open', (select count(*) from app.mod_archive where restored_at is null),
    'unanswered_7d', (select count(*) from app.posts p where p.deleted_at is null and p.created_at > v7
                        and not exists (select 1 from app.comments c where c.post_id = p.id)
                        and not exists (select 1 from app.reactions r where r.post_id = p.id)),
    'with_link_7d', (select count(*) from app.posts p where p.deleted_at is null and p.created_at > v7 and app.has_link(p.body)),
    'reasons', coalesce((select jsonb_agg(jsonb_build_object('reason', q.reason, 'n', q.n) order by q.n desc) from (
        select reason, count(*) n from app.reports where created_at > v7 group by 1) q), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', g.day, 'posts', g.posts, 'comments', g.comments, 'reports', g.reports) order by g.day) from (
        select d.day,
          (select count(*) from app.posts p where p.deleted_at is null and p.created_at::date = d.day) posts,
          (select count(*) from app.comments c where c.created_at::date = d.day) comments,
          (select count(*) from app.reports r where r.created_at::date = d.day) reports
        from (select generate_series(current_date - 6, current_date, interval '1 day')::date as day) d) g), '[]'::jsonb),
    'reported', coalesce((select jsonb_agg(jsonb_build_object('post', t.target_id, 'n', t.n) order by t.n desc) from (
        select target_id, count(*) n from app.reports where target_kind = 'post' and created_at > v7
        group by 1 order by 2 desc limit 5) t), '[]'::jsonb));
end $fn$;
revoke all on function api.admin_feed_health() from public, anon;
grant execute on function api.admin_feed_health() to authenticated;

create or replace function api.admin_archive_export() returns jsonb
language plpgsql volatile security definer set search_path='' as $fn$
declare v_csv text; v_rows int := 0; v_cap int := 5000;
begin
  if not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_archive_export', 10);
  select count(*) into v_rows from (select 1 from app.mod_archive limit v_cap) q;
  select coalesce(string_agg(line, E'\n' order by ord), '') into v_csv from (
    select 0 ord, 'id,kind,target_id,author,body,removed_at,removed_by,restored_at,report_id'::text line
    union all
    select 1 + row_number() over (order by a.removed_at), concat_ws(',', a.id, app.csv_field(a.kind), a.target_id,
      app.csv_field(coalesce((select p.username from app.profiles p where p.id = a.author), '')), app.csv_field(a.body),
      a.removed_at, app.csv_field(coalesce((select p.username from app.profiles p where p.id = a.removed_by), '')),
      coalesce(a.restored_at::text, ''), coalesce(a.report_id::text, ''))
    from (select * from app.mod_archive order by removed_at limit v_cap) a) q;
  return jsonb_build_object('rows', v_rows, 'capped', v_rows >= v_cap, 'csv', v_csv);
end $fn$;
revoke all on function api.admin_archive_export() from public, anon;
grant execute on function api.admin_archive_export() to authenticated;
