-- 085: the database-side mail runner is not needed. Supabase Auth already sends its own confirmation and password-reset
-- mail through the project's Brevo SMTP, so the cron job goes away and the SMTP password is removed from the database
-- instead of sitting there unused.
select cron.unschedule('luxa-mail') where exists (select 1 from cron.job where jobname = 'luxa-mail');
drop function if exists app.mail_tick();
drop table if exists app.mail_sent_log;
drop table if exists app.mail_settings;
delete from app.email_queue where sent_at is null;
notify pgrst, 'reload schema';
