-- 057: a preview exception, off by default and only ever set on staging.
--
-- The owner reviews the rebuild on a preview account with the owner role, and the second factor is required of staff.
-- He asked for the review to run without it, on staging only. The switch is a text setting, 'preview_mode', which is
-- '0' unless someone sets it: production keeps the rule unless an owner deliberately turns the switch on there too,
-- and turning it off again is one row. The member screen reads the same flag so the warning strip disappears with it.

create or replace function app.preview_mode() returns boolean language sql stable security definer set search_path='' as
$$ select coalesce((select value from app.settings_text where key='preview_mode'),'0') = '1' $$;

create or replace function app.require_staff_aal2() returns void language plpgsql stable security definer set search_path='' as $$
begin
  if app.preview_mode() then return; end if;
  if (app.is_role('moderator') or app.is_role('admin') or app.is_role('owner')) and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then
    raise exception 'second factor required' using errcode='42501';
  end if;
end $$;

create or replace function api.me() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p app.profiles; rl text[];
begin
  select * into p from app.profiles where id=auth.uid();
  select coalesce(array_agg(role),'{}') into rl from app.roles where user_id=auth.uid();
  return jsonb_build_object('id',auth.uid(),'username',p.username,'display_name',p.display_name,'avatar_key',p.avatar_key,
    'country',p.country,'governorate',p.governorate,'hide_location',p.hide_location,'kids_mode',p.kids_mode,
    'completed',coalesce(p.completed,false),'roles',rl,
    'locked',app.kids_locked(auth.uid()),
    'lock_reason',case when app.kids_locked(auth.uid()) then 'kids_package' else null end,
    'kids_games',coalesce(p.kids_games,true),
    'closed',app.is_closed(auth.uid()),
    'preview',app.preview_mode());
end $$;
