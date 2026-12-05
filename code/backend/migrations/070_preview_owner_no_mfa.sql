-- The owner's preview account has no second factor enrolled (there is no authenticator app behind a preview login),
-- so every staff page closed on him with "second factor required" while the rest of the site worked. The rule itself
-- stays: staff need aal2. What this adds is one narrow, explicit door for that single preview account, and only when
-- the site says it is a preview site.
--
-- The switch is a settings row seeded '0'. The staging database sets it to '1' once; production never does, so on
-- production the staff rule is exactly what it was: aal2 or nothing. Even where the switch is on, the door only opens
-- for the owner role on the one preview address, and never for a moderator or an admin.
create or replace function app.require_staff_aal2() returns void language plpgsql stable security definer set search_path='' as $$
declare
  v_open text;
begin
  if not (app.is_role('moderator') or app.is_role('admin') or app.is_role('owner')) then
    return;
  end if;
  if coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2' then
    return;
  end if;
  select value into v_open from app.settings_text where key = 'preview_owner_no_mfa';
  if coalesce(v_open, '0') = '1'
     and app.is_role('owner')
     and coalesce(auth.jwt()->>'email', '') = 'owner@luxa-academy.pages.dev' then
    return;
  end if;
  raise exception 'second factor required' using errcode='42501';
end $$;

insert into app.settings_text(key, value) values ('preview_owner_no_mfa', '0')
on conflict (key) do nothing;
