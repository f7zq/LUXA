-- 126: ad slots, built and switched off. The seven places the plan names exist as rows from day one, each one off, and
-- the whole system sits behind a single global switch. Nothing renders while it is off, so the site today is ad-free and
-- the structure is ready for the day the owner's AdSense account is approved.
-- Non-personalized for kids is not a client choice: the server says the caller is a kid and the client must not ask for a
-- personalized slot. Supporter accounts and anyone the owner blocked see nothing.

create table if not exists app.ad_slots(
  slot text primary key check (slot ~ '^[a-z_]{3,20}$'),
  enabled boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  repeat_every int not null default 1 check (repeat_every between 1 and 20),
  note text check (char_length(note) <= 200),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table app.ad_slots enable row level security;

insert into app.ad_slots(slot, repeat_every, note) values
  ('feed', 1, 'بين المنشورات في الفيد'),
  ('games', 1, 'بين أقسام صفحة الألعاب'),
  ('lessons', 6, 'كل ٦ دروس في قائمة الدروس'),
  ('board', 1, 'بانر صغير في المتصدرين والتحديات'),
  ('drills', 1, 'بين التدريبات في مركز التدريب'),
  ('pages', 1, 'صفحة المتصلين الآن وخريطة الموقع'),
  ('chat', 1, 'الدردشة العامة')
on conflict (slot) do nothing;

-- One row per member whose ads the owner turned off, and until when. A block that has run out stays as history.
create table if not exists app.ad_blocks(
  user_id uuid primary key references auth.users(id) on delete cascade,
  until timestamptz not null,
  note text check (char_length(note) <= 200),
  set_by uuid references auth.users(id) on delete set null,
  set_at timestamptz not null default now()
);
alter table app.ad_blocks enable row level security;

insert into app.settings_text(key, value) values
  ('ads_enabled', '0'),
  ('ads_publisher', ''),
  ('ads_test', '0')
on conflict (key) do nothing;

-- What a page asks before it draws anything: is the system on at all, what publisher id, and may this visitor see ads.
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
  return jsonb_build_object('on', true, 'publisher', v_pub, 'test', v_test, 'kid', v_kid,
    'slots', coalesce((select jsonb_agg(jsonb_build_object('slot', s.slot, 'repeat', s.repeat_every) order by s.slot)
      from app.ad_slots s
      where s.enabled
        and (s.starts_at is null or s.starts_at <= now())
        and (s.ends_at is null or s.ends_at > now())), '[]'::jsonb));
end $$;
revoke all on function api.ad_state() from public;
grant execute on function api.ad_state() to anon, authenticated;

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
        'ends', s.ends_at, 'repeat', s.repeat_every, 'note', s.note) order by s.slot) from app.ad_slots s), '[]'::jsonb),
    'blocks', coalesce((select jsonb_agg(jsonb_build_object('user', app.display_of(b.user_id), 'until', b.until,
        'note', b.note) order by b.until desc) from (select * from app.ad_blocks where until > now() order by until desc limit 50) b), '[]'::jsonb));
end $$;
revoke all on function api.admin_ads() from public, anon;
grant execute on function api.admin_ads() to authenticated;

create or replace function api.admin_ads_set(p_enabled boolean, p_publisher text, p_test boolean) returns void
language plpgsql volatile security definer set search_path='' as $$
declare v_pub text := btrim(coalesce(p_publisher, ''));
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_ads_set', 30);
  if v_pub <> '' and v_pub !~ '^ca-pub-[0-9]{16}$' then raise exception 'bad publisher' using errcode='22023'; end if;
  if p_enabled and v_pub = '' then raise exception 'publisher required' using errcode='22023'; end if;
  insert into app.settings_text(key, value, updated_by, updated_at) values ('ads_enabled', case when p_enabled then '1' else '0' end, auth.uid(), now())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  insert into app.settings_text(key, value, updated_by, updated_at) values ('ads_publisher', v_pub, auth.uid(), now())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  insert into app.settings_text(key, value, updated_by, updated_at) values ('ads_test', case when p_test then '1' else '0' end, auth.uid(), now())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  perform app.log_admin('ads_set', case when p_enabled then 'on' else 'off' end, null);
end $$;
revoke all on function api.admin_ads_set(boolean, text, boolean) from public, anon;
grant execute on function api.admin_ads_set(boolean, text, boolean) to authenticated;

create or replace function api.admin_ad_slot(p_slot text, p_enabled boolean, p_starts timestamptz default null,
  p_ends timestamptz default null, p_repeat int default 1, p_note text default null) returns void
language plpgsql volatile security definer set search_path='' as $$
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_ad_slot', 60);
  if p_repeat is null or p_repeat < 1 or p_repeat > 20 then raise exception 'bad repeat' using errcode='22023'; end if;
  if p_starts is not null and p_ends is not null and p_ends <= p_starts then raise exception 'bad window' using errcode='22023'; end if;
  update app.ad_slots set enabled = coalesce(p_enabled, enabled), starts_at = p_starts, ends_at = p_ends,
    repeat_every = p_repeat, note = left(p_note, 200), updated_at = now(), updated_by = auth.uid()
  where slot = p_slot;
  if not found then raise exception 'unknown slot' using errcode='22023'; end if;
  perform app.log_admin('ad_slot', p_slot, case when p_enabled then 'on' else 'off' end);
end $$;
revoke all on function api.admin_ad_slot(text, boolean, timestamptz, timestamptz, int, text) from public, anon;
grant execute on function api.admin_ad_slot(text, boolean, timestamptz, timestamptz, int, text) to authenticated;

create or replace function api.admin_ad_block(p_username text, p_days int, p_note text default null) returns void
language plpgsql volatile security definer set search_path='' as $$
declare v_id uuid;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_ad_block', 30);
  if p_days is null or p_days < 1 or p_days > 3650 then raise exception 'bad days' using errcode='22023'; end if;
  select id into v_id from app.profiles where lower(username) = lower(btrim(coalesce(p_username, '')));
  if v_id is null then raise exception 'no such member' using errcode='22023'; end if;
  insert into app.ad_blocks(user_id, until, note, set_by) values (v_id, now() + make_interval(days => p_days), left(p_note, 200), auth.uid())
    on conflict (user_id) do update set until = excluded.until, note = excluded.note, set_by = excluded.set_by, set_at = now();
  perform app.log_admin('ad_block', v_id::text, p_days::text);
end $$;
revoke all on function api.admin_ad_block(text, int, text) from public, anon;
grant execute on function api.admin_ad_block(text, int, text) to authenticated;

create or replace function api.admin_ad_unblock(p_username text) returns void
language plpgsql volatile security definer set search_path='' as $$
declare v_id uuid;
begin
  if not (app.is_role('owner') or app.is_role('admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_ad_unblock', 30);
  select id into v_id from app.profiles where lower(username) = lower(btrim(coalesce(p_username, '')));
  if v_id is null then raise exception 'no such member' using errcode='22023'; end if;
  delete from app.ad_blocks where user_id = v_id;
  perform app.log_admin('ad_unblock', v_id::text, null);
end $$;
revoke all on function api.admin_ad_unblock(text) from public, anon;
grant execute on function api.admin_ad_unblock(text) to authenticated;
