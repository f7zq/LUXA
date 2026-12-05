-- 127: each ad slot carries its own AdSense unit id, and the test placeholder is for staff eyes only.
-- AdSense issues one unit id per placement; without it a slot cannot render a real ad, so the column is what the owner
-- fills in from his account. Until then a slot that is switched on has nothing to draw, which is the safe direction.
alter table app.ad_slots add column if not exists unit_id text check (unit_id is null or unit_id ~ '^[0-9]{6,20}$');

create or replace function api.ad_state() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_uid uuid := auth.uid(); v_on boolean; v_pub text; v_test boolean; v_kid boolean := false; v_prem boolean := false; v_blocked boolean := false;
begin
  v_on := coalesce((select value from app.settings_text where key='ads_enabled'), '0') = '1';
  v_pub := coalesce((select value from app.settings_text where key='ads_publisher'), '');
  v_test := coalesce((select value from app.settings_text where key='ads_test'), '0') = '1';
  if not v_on or v_pub !~ '^ca-pub-[0-9]{16}$' then
    return jsonb_build_object('on', false, 'slots', '[]'::jsonb);
  end if;
  if v_uid is not null then
    v_kid := app.is_kid(v_uid);
    v_prem := app.is_premium(v_uid);
    v_blocked := exists(select 1 from app.ad_blocks b where b.user_id = v_uid and b.until > now());
  end if;
  if v_prem or v_blocked then
    return jsonb_build_object('on', false, 'slots', '[]'::jsonb);
  end if;
  -- the dashed placeholder that shows where an ad would sit is a preview for the owner and the staff, never for visitors
  return jsonb_build_object('on', true, 'publisher', v_pub,
    'test', v_test and coalesce(app.is_role('owner') or app.is_role('admin'), false), 'kid', v_kid,
    'slots', coalesce((select jsonb_agg(jsonb_build_object('slot', s.slot, 'repeat', s.repeat_every, 'unit', s.unit_id) order by s.slot)
      from app.ad_slots s
      where s.enabled
        and (s.starts_at is null or s.starts_at <= now())
        and (s.ends_at is null or s.ends_at > now())), '[]'::jsonb));
end $$;
revoke all on function api.ad_state() from public;
grant execute on function api.ad_state() to anon, authenticated;

-- The slot writer takes the unit id too, so the panel can save a placement in one call.
drop function if exists api.admin_ad_slot(text, boolean, timestamptz, timestamptz, int, text);
create or replace function api.admin_ad_slot(p_slot text, p_enabled boolean, p_starts timestamptz default null,
  p_ends timestamptz default null, p_repeat int default 1, p_note text default null, p_unit text default null) returns void
language plpgsql volatile security definer set search_path='' as $$
declare v_unit text := nullif(btrim(coalesce(p_unit, '')), '');
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_ad_slot', 60);
  if p_repeat is null or p_repeat < 1 or p_repeat > 20 then raise exception 'bad repeat' using errcode='22023'; end if;
  if p_starts is not null and p_ends is not null and p_ends <= p_starts then raise exception 'bad window' using errcode='22023'; end if;
  if v_unit is not null and v_unit !~ '^[0-9]{6,20}$' then raise exception 'bad unit' using errcode='22023'; end if;
  update app.ad_slots set enabled = coalesce(p_enabled, enabled), starts_at = p_starts, ends_at = p_ends,
    repeat_every = p_repeat, note = left(p_note, 200), unit_id = v_unit, updated_at = now(), updated_by = auth.uid()
  where slot = p_slot;
  if not found then raise exception 'unknown slot' using errcode='22023'; end if;
  perform app.log_admin('ad_slot', p_slot, case when p_enabled then 'on' else 'off' end);
end $$;
revoke all on function api.admin_ad_slot(text, boolean, timestamptz, timestamptz, int, text, text) from public, anon;
grant execute on function api.admin_ad_slot(text, boolean, timestamptz, timestamptz, int, text, text) to authenticated;

-- The panel reads the unit id back with the rest of the slot.
create or replace function api.admin_ads() returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_ads', 60);
  return jsonb_build_object(
    'enabled', coalesce((select value from app.settings_text where key='ads_enabled'), '0') = '1',
    'publisher', coalesce((select value from app.settings_text where key='ads_publisher'), ''),
    'test', coalesce((select value from app.settings_text where key='ads_test'), '0') = '1',
    'slots', coalesce((select jsonb_agg(jsonb_build_object('slot', s.slot, 'enabled', s.enabled, 'starts', s.starts_at,
        'ends', s.ends_at, 'repeat', s.repeat_every, 'note', s.note, 'unit', s.unit_id) order by s.slot) from app.ad_slots s), '[]'::jsonb),
    'blocks', coalesce((select jsonb_agg(jsonb_build_object('user', app.display_of(b.user_id), 'until', b.until,
        'note', b.note) order by b.until desc) from (select * from app.ad_blocks where until > now() order by until desc limit 50) b), '[]'::jsonb));
end $$;
revoke all on function api.admin_ads() from public, anon;
grant execute on function api.admin_ads() to authenticated;
