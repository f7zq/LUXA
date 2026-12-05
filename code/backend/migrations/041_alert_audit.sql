-- 041_alert_audit.sql — the audit row that handling an owner alert was missing (PASS 67 finding, main's go-ahead 3 Dec 11:54 PM).
-- Audit only: the alert is still stamped handled exactly as before, and the function's answer does not change.
-- One row per alert, written the first time it is handled; a second call on an already handled alert writes nothing.
-- Idempotent.

alter table app.mod_actions drop constraint if exists mod_actions_action_check;
alter table app.mod_actions add constraint mod_actions_action_check
  check (action in ('warn','suspend','ban','unban','dismiss','note','content_deleted','content_edited',
                    'gift_points','revoke_points','gift_badge','revoke_badge','alert_handled'));

create or replace function api.admin_alert_handle(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare v_user uuid; v_handled timestamptz;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  select user_id, handled_at into v_user, v_handled from app.owner_alerts where id = p_id for update;
  if v_user is null then return; end if;
  if v_handled is not null then return; end if;
  update app.owner_alerts set handled_at = now() where id = p_id;
  insert into app.mod_actions(actor, target_user, action, reason)
    values (auth.uid(), v_user, 'alert_handled', 'alert #' || p_id);
end $$;
