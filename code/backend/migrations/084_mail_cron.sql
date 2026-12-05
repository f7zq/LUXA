-- 084: the mail runner lives inside the database. pg_cron fires every five minutes, pg_net posts to Brevo's HTTP API,
-- and a small log keeps each queued message from being sent twice. The Brevo key sits in app.mail_settings, which has
-- RLS on and no policy, so only these security definer functions can read it.
create extension if not exists pg_net;

create table if not exists app.mail_settings(
  id int primary key default 1,
  api_key text not null,
  from_email text not null default 'no-reply@luxa.academy',
  from_name text not null default 'LUXA',
  enabled boolean not null default true,
  check (id = 1));
alter table app.mail_settings enable row level security;

create table if not exists app.mail_sent_log(
  request_id bigint primary key,
  queue_id bigint not null references app.email_queue(id) on delete cascade,
  sent_at timestamptz not null default now(),
  checked boolean not null default false,
  unique (queue_id));
alter table app.mail_sent_log enable row level security;

-- One tick: read the answers to what was posted last time, then post up to five new messages.
create or replace function app.mail_tick() returns void language plpgsql security definer set search_path='' as $fn$
declare s app.mail_settings; it record; v_req bigint; v_res net._http_response;
begin
  select * into s from app.mail_settings where id = 1;
  if not found or not s.enabled then return; end if;

  -- answers that arrived since the last tick
  for it in select l.request_id, l.queue_id from app.mail_sent_log l where not l.checked loop
    select * into v_res from net._http_response r where r.id = it.request_id;
    if not found then continue; end if;
    if v_res.status_code between 200 and 299 then
      update app.email_queue set sent_at = now(), error = null where id = it.queue_id and sent_at is null;
    else
      update app.email_queue set error = left('brevo ' || v_res.status_code || ' ' || coalesce(v_res.content, ''), 300)
        where id = it.queue_id and sent_at is null;
    end if;
    update app.mail_sent_log set checked = true where request_id = it.request_id;
  end loop;

  for it in select q.id, q.to_email, q.subject, q.body from app.email_queue q
    where q.sent_at is null and q.error is null
      and not exists (select 1 from app.mail_sent_log l where l.queue_id = q.id)
    order by q.id limit 5 loop
    v_req := net.http_post(
      url := 'https://api.brevo.com/v3/smtp/email',
      headers := jsonb_build_object('api-key', s.api_key, 'content-type', 'application/json', 'accept', 'application/json'),
      body := jsonb_build_object(
        'sender', jsonb_build_object('email', s.from_email, 'name', s.from_name),
        'to', jsonb_build_array(jsonb_build_object('email', it.to_email)),
        'subject', it.subject,
        'textContent', it.body));
    insert into app.mail_sent_log(request_id, queue_id) values (v_req, it.id) on conflict do nothing;
  end loop;
end $fn$;

revoke all on function app.mail_tick() from public, anon, authenticated;

-- Every five minutes; re-running this migration replaces the schedule instead of adding a second one.
select cron.unschedule('luxa-mail') where exists (select 1 from cron.job where jobname = 'luxa-mail');
select cron.schedule('luxa-mail', '*/5 * * * *', $$select app.mail_tick()$$);

notify pgrst, 'reload schema';
