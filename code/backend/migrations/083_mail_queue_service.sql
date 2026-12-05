-- 083: the queue the cron Worker drains. The owner-facing api.email_queue_pending/done stay as they are; these two are
-- granted to service_role only, so the only caller is the Worker holding the service key.
create or replace function api.mail_pending(p_limit int default 20)
returns jsonb language plpgsql security definer set search_path='' as $fn$
begin
  return jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'to', q.to_email, 'subject', q.subject, 'body', q.body) order by q.id)
    from (select * from app.email_queue where sent_at is null order by id limit least(greatest(coalesce(p_limit,20),1),100)) q), '[]'::jsonb));
end $fn$;

create or replace function api.mail_done(p_id bigint, p_error text default null)
returns void language plpgsql security definer set search_path='' as $fn$
begin
  if p_error is null then
    update app.email_queue set sent_at = now(), error = null where id = p_id and sent_at is null;
  else
    update app.email_queue set error = left(p_error, 300) where id = p_id and sent_at is null;
  end if;
end $fn$;

revoke all on function api.mail_pending(int), api.mail_done(bigint, text) from public, anon, authenticated;
grant execute on function api.mail_pending(int), api.mail_done(bigint, text) to service_role;

notify pgrst, 'reload schema';
