-- 116: phase 12 — the expired-data cleanup. One call deletes what has outlived its retention: the moderation archive
-- (the plan's 30 days), read notifications, sign-in counters, typing pulses, certificate-verify counters, the robot's
-- usage rows, public hit counters, sent mail, old monitor runs, and finished rooms. Nothing a member wrote is touched.
create or replace function app.purge_expired() returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare v_days int := app.retention_days(); v_n jsonb := '{}'::jsonb; v_c int; v_closures int;
begin
  delete from app.mod_archive where restored_at is null and removed_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('mod_archive', v_c);

  delete from app.notifications where read_at is not null and created_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('notifications', v_c);

  delete from app.login_attempts where window_start < now() - interval '7 days';
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('login_attempts', v_c);

  delete from app.chat_typing where at < now() - interval '1 hour';
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('chat_typing', v_c);

  delete from app.cert_verify_hits where at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('cert_verify_hits', v_c);

  delete from app.bot_usage where created_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('bot_usage', v_c);

  delete from app.bot_events where created_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('bot_events', v_c);

  delete from app.public_hits where at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('public_hits', v_c);

  delete from app.email_queue where sent_at is not null and sent_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('email_queue', v_c);

  delete from app.monitor_findings where at < now() - make_interval(days => v_days * 3);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('monitor_findings', v_c);

  delete from app.monitor_runs where started_at < now() - make_interval(days => v_days * 3);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('monitor_runs', v_c);

  delete from app.game_lobbies where status <> 'open' and created_at < now() - interval '1 day';
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('game_lobbies', v_c);

  delete from app.recovery_codes where used_at is not null and used_at < now() - make_interval(days => v_days);
  get diagnostics v_c = row_count; v_n := v_n || jsonb_build_object('recovery_codes', v_c);

  v_closures := app.purge_due_closures();
  return v_n || jsonb_build_object('closed_accounts', v_closures, 'retention_days', v_days, 'at', now());
end $fn$;

create or replace function api.admin_purge_expired() returns jsonb
language plpgsql security definer set search_path='' as $fn$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_purge_expired', 6);
  return app.purge_expired();
end $fn$;

revoke execute on function api.admin_purge_expired() from public, anon;
grant execute on function api.admin_purge_expired() to authenticated;
revoke execute on function app.purge_expired() from public, anon, authenticated;
notify pgrst, 'reload schema';
