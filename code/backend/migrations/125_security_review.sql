-- 125: findings from the full security review (phase 12). Each block is a hole the review found, not a rewrite.
-- (1) One table in the app schema was created without row level security. Nothing could reach it (no client holds any
--     grant on the schema), but "every app table is closed" has to be true without an exception list.
-- (2) Three staff functions skipped the second-factor check every other staff action makes: a leaked staff password
--     alone could raise a site-wide XP boost or clear an owner alert.
-- (3) The mail queue functions carried no check of their own; only the service role can call them, and now they say so.
-- (5) api.mail_pending and api.mail_done were a second copy of api.email_queue_pending / email_queue_done with weaker
--     gating (service role only, no second factor) and no caller at all: the staff pair is the one the panel uses, and the
--     service role cannot even reach the api schema. Two functions that do one job is one too many, so the copy goes.

-- (4) Every function in the app schema was executable by anyone through the default PUBLIC grant. No client can reach
--     that schema, so this closed no open door, but it removes the default that would become one the day a grant is added.

alter table app.chat_stickers enable row level security;

CREATE OR REPLACE FUNCTION api.admin_alerts()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform app.require_staff_aal2();
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'kind',a.kind,'user',app.display_of(a.user_id),'note',a.note,'at',a.created_at,'handled',a.handled_at is not null) order by a.id desc)
    from (select * from app.owner_alerts order by id desc limit 50) a),'[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION api.admin_alert_handle(p_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid; v_handled timestamptz;
begin
  perform app.require_staff_aal2();
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  select user_id, handled_at into v_user, v_handled from app.owner_alerts where id = p_id for update;
  if v_user is null then return; end if;
  if v_handled is not null then return; end if;
  update app.owner_alerts set handled_at = now() where id = p_id;
  insert into app.mod_actions(actor, target_user, action, reason)
    values (auth.uid(), v_user, 'alert_handled', 'alert #' || p_id);
end $function$;

CREATE OR REPLACE FUNCTION api.admin_xp_boost(p_hours integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform app.require_staff_aal2();
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('xp_boost',10);
  if p_hours < 0 or p_hours > 72 then raise exception 'bad hours' using errcode='22023'; end if;
  insert into app.settings(key,value) values('xp_boost_until', case when p_hours=0 then 0 else extract(epoch from now())::int + p_hours*3600 end)
    on conflict(key) do update set value=excluded.value, updated_at=now();
end $function$;

CREATE OR REPLACE FUNCTION api.mail_pending(p_limit integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- service only: the queue carries recipients and bodies, so a client token must never read it.
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::json->>'role', '') <> 'service_role' then
    raise exception 'forbidden' using errcode='42501';
  end if;
  return jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'to', q.to_email, 'subject', q.subject, 'body', q.body) order by q.id)
    from (select * from app.email_queue where sent_at is null order by id limit least(greatest(coalesce(p_limit,20),1),100)) q), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION api.mail_done(p_id bigint, p_error text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- service only: the queue carries recipients and bodies, so a client token must never read it.
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::json->>'role', '') <> 'service_role' then
    raise exception 'forbidden' using errcode='42501';
  end if;
  if p_error is null then
    update app.email_queue set sent_at = now(), error = null where id = p_id and sent_at is null;
  else
    update app.email_queue set error = left(p_error, 300) where id = p_id and sent_at is null;
  end if;
end $function$;

-- (4) The api functions are the only way in. They run as their owner, so they keep their own access to app.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;

drop function if exists api.mail_pending(integer);
drop function if exists api.mail_done(bigint, text);
