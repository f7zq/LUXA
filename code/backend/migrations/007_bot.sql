-- LUXA v2, migration 007: the robot (slice 5). Idempotent.
-- The server is the only authority: the daily limit, the age band, the approved answer memory, the gap queue and the
-- owner's settings all live here. The model call happens in a Pages Function (server-side key only); the database decides
-- whether a call is allowed, what context it gets, and what is stored.
-- Privacy: text is masked before it ever leaves the database (app.mask_pii) and only the masked text is stored.
-- The gap queue carries no user id at all: a question, an age band, and a date.

-- ---------- masking ----------
-- Emails, links and long digit runs (phone numbers, order references) are replaced before the text reaches a model or a table.
create or replace function app.mask_pii(p text) returns text language sql immutable set search_path='' as $$
  select left(
    regexp_replace(
      regexp_replace(
        regexp_replace(coalesce(p,''), '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[بريد]', 'g'),
        'https?://[^[:space:]]+', '[رابط]', 'g'),
      '[+]?[0-9][0-9 -]{6,}[0-9]', '[رقم]', 'g'),
    1000)
$$;

-- answer-memory key: lowercase, alef/yaa/taa-marbuta folded to one spelling (people type both), no Arabic diacritics,
-- punctuation folded to single spaces, capped.
create or replace function app.bot_key(p text) returns text language sql immutable set search_path='' as $$
  select left(trim(regexp_replace(
           regexp_replace(translate(lower(coalesce(p,'')), 'أإآٱىة', 'اااايه'), E'[\u064B-\u0652]', '', 'g'),
           '[[:punct:][:space:]]+', ' ', 'g')), 120)
$$;

-- ---------- tables ----------
-- one row per message in the robot chat; the body is always the masked text.
create table if not exists app.bot_messages(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('lesson','free')),
  role text not null check (role in ('user','bot')),
  body text not null check (char_length(body) between 1 and 4000),
  provider text,
  tokens int,
  created_at timestamptz not null default now()
);
create index if not exists bot_messages_user on app.bot_messages(user_id, created_at desc);

-- one row per request: reserved -> consumed (counts against the daily limit) or failed (free).
create table if not exists app.bot_usage(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  mode text not null default 'free' check (mode in ('lesson','free')),
  status text not null check (status in ('reserved','consumed','failed','cached')),
  provider text,
  tokens int,
  qtext text,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
-- one request in flight per student: no parallel farming, and a dead request cannot block the next one for long.
create unique index if not exists bot_usage_one_open on app.bot_usage(user_id) where status='reserved';
create index if not exists bot_usage_day on app.bot_usage(user_id, day, status);

-- the owner-approved answer memory: only these rows are ever served without a model call.
create table if not exists app.bot_answers(
  key text primary key,
  question text not null check (char_length(question) between 1 and 300),
  answer_ar text not null check (char_length(answer_ar) between 1 and 2000),
  answer_en text check (answer_en is null or char_length(answer_en) <= 2000),
  approved_by uuid not null,
  approved_at timestamptz not null default now(),
  uses int not null default 0,
  source text not null default 'owner' check (source in ('owner','gap'))
);

-- the gap queue: anonymous by construction (no user_id column), 15+ only, deleted after the keep window.
create table if not exists app.bot_gaps(
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  question text not null check (char_length(question) between 1 and 300),
  age_band text not null check (age_band in ('u18','18-24','25+')),
  times int not null default 1,
  status text not null default 'new' check (status in ('new','answered','deleted')),
  draft text check (draft is null or char_length(draft) <= 2000),
  asked_at timestamptz not null default now(),
  expires_at timestamptz not null,
  decided_by uuid,
  decided_at timestamptz
);
create index if not exists bot_gaps_new on app.bot_gaps(status, asked_at desc);

-- what the owner did: limit changes, approvals, deletions. Read-only for him, never edited or deleted.
create table if not exists app.bot_events(
  id bigserial primary key,
  actor uuid,
  action text not null check (action ~ '^[a-z_]{3,40}$'),
  detail text,
  created_at timestamptz not null default now()
);

-- model providers, in order. Only providers whose key exists in the server environment are used; paid models are refused.
create table if not exists app.bot_providers(
  name text primary key check (name ~ '^[a-z]{3,20}$'),
  base_url text not null check (base_url ~ '^https://[A-Za-z0-9.-]+(/[A-Za-z0-9._/-]*)?$'),
  model text not null default '' check (char_length(model) <= 80),
  key_env text not null check (key_env ~ '^[A-Z][A-Z0-9_]{2,39}$'),
  ord int not null default 100,
  enabled boolean not null default true,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
-- the model id is deliberately NOT seeded: the free list changes, so the owner picks one from his panel.
-- Until he does, the robot answers with the fixed fallback and the panel says so.
insert into app.bot_providers(name,base_url,model,key_env,ord) values
  ('openrouter','https://openrouter.ai/api/v1','','OPENROUTER_API_KEY',10)
on conflict(name) do nothing;

alter table app.bot_messages enable row level security;
alter table app.bot_usage enable row level security;
alter table app.bot_answers enable row level security;
alter table app.bot_gaps enable row level security;
alter table app.bot_events enable row level security;
alter table app.bot_providers enable row level security;

-- ---------- settings ----------
insert into app.settings_text(key,value) values
  ('bot_enabled','0'),
  ('bot_daily_adult','30'),
  ('bot_daily_minor','30'),
  ('bot_daily_kids','15'),
  ('bot_max_tokens','400'),
  ('bot_gap_keep_days','90'),
  ('bot_support_hint','')
on conflict(key) do nothing;

-- ---------- helpers ----------
create or replace function app.age_band(p_user uuid) returns text language sql stable security definer set search_path='' as $$
  select coalesce((
    select case
      when p.kids_mode or (p.birth_year is not null and extract(year from now())::int - p.birth_year < 15) then 'u15'
      when p.birth_year is not null and extract(year from now())::int - p.birth_year < 18 then 'u18'
      when p.birth_year is not null and extract(year from now())::int - p.birth_year < 25 then '18-24'
      else '25+' end
    from app.profiles p where p.id=p_user), '25+')
$$;

create or replace function app.bot_daily_limit(p_band text) returns int language sql stable security definer set search_path='' as $$
  select case p_band
    when 'u15' then app.setting_text('bot_daily_kids','15')::int
    when 'u18' then app.setting_text('bot_daily_minor','30')::int
    else app.setting_text('bot_daily_adult','30')::int end
$$;

create or replace function app.bot_used(p_user uuid) returns int language sql stable security definer set search_path='' as $$
  select coalesce(count(*),0)::int from app.bot_usage
   where user_id=p_user and day=(now() at time zone 'utc')::date and status='consumed'
$$;

-- lesson context comes from the database, never from the browser: the activity must be open for this student.
create or replace function app.bot_lesson_context(p_user uuid, p_activity text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c app.learn_content; a app.learn_path; v_words jsonb;
begin
  select * into c from app.learn_content where item_id=p_activity;
  select * into a from app.learn_path where activity_id=p_activity;
  select coalesce(jsonb_agg(e->>'word'),'[]'::jsonb) into v_words
    from (select jsonb_array_elements(case when jsonb_typeof(c.payload->'words')='array' then c.payload->'words' else '[]'::jsonb end) as e limit 8) t;
  return jsonb_build_object('mode','lesson','activity',p_activity,
    'level',coalesce(a.level,c.level),'unit',a.unit,
    'title',coalesce(c.payload->>'title',c.payload->>'word',''),'words',v_words);
end $$;

create or replace function app.log_bot(p_actor uuid, p_action text, p_detail text default null) returns void language sql security definer set search_path='' as $$
  insert into app.bot_events(actor,action,detail) values(p_actor,p_action,left(coalesce(p_detail,''),300))
$$;

-- the gap queue stays small: at most 100 new questions a day, and a repeat question just raises its counter.
create or replace function app.add_gap(p_question text, p_band text) returns boolean language plpgsql security definer set search_path='' as $$
declare v_key text; v_band text; v_days int;
begin
  if p_band='u15' then return false; end if;                     -- under-15 questions never leave the chat
  if (select count(*) from app.bot_gaps where asked_at >= now() - interval '1 day') >= 100 then return false; end if;
  v_key := app.bot_key(p_question);
  if v_key='' then return false; end if;
  v_band := case when p_band='u18' then 'u18' when p_band='18-24' then '18-24' else '25+' end;
  v_days := app.setting_text('bot_gap_keep_days','90')::int;
  insert into app.bot_gaps(key,question,age_band,expires_at)
    values(v_key,left(p_question,300),v_band,now() + make_interval(days => v_days))
    on conflict(key) do update set times=app.bot_gaps.times+1, asked_at=now();
  return true;
end $$;

-- ---------- student functions ----------
create or replace function api.bot_config() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_band text; v_limit int; v_used int; v_on boolean;
begin
  perform app.rate_limit('bot_config', 30);
  v_on := app.setting_text('bot_enabled','0')='1';
  v_band := app.age_band(auth.uid());
  v_limit := app.bot_daily_limit(v_band);
  v_used := app.bot_used(auth.uid());
  return jsonb_build_object('enabled',v_on,'band',v_band,'kids',v_band='u15','limit',v_limit,'used',v_used,
    'left',greatest(v_limit-v_used,0),'modes',jsonb_build_array('lesson','free'),
    'notice',case when v_on then '' else 'البوت متوقف مؤقتًا.' end);
end $$;

create or replace function api.bot_begin(p_mode text, p_activity text default null, p_text text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_band text; v_limit int; v_used int; v_text text; v_key text; v_ans app.bot_answers;
        v_usage uuid; v_ctx jsonb;
begin
  perform app.rate_limit('bot_begin', 20);
  if p_mode is null or p_mode not in ('lesson','free') then raise exception 'bad mode' using errcode='22023'; end if;
  if p_text is null or char_length(trim(p_text)) < 1 then raise exception 'empty question' using errcode='22023'; end if;
  if char_length(p_text) > 600 then raise exception 'question too long' using errcode='22023'; end if;
  if app.setting_text('bot_enabled','0') <> '1' then return jsonb_build_object('ok',false,'reason','disabled'); end if;

  v_band := app.age_band(auth.uid());
  v_limit := app.bot_daily_limit(v_band);
  v_text := app.mask_pii(trim(p_text));
  v_key := app.bot_key(p_text);

  if p_mode='lesson' then
    if p_activity is null or not app.activity_open(auth.uid(), p_activity) then
      return jsonb_build_object('ok',false,'reason','not_open');
    end if;
    -- an unsolved test on this activity: the answer is never handed out, by rule, from the server
    if exists(select 1 from app.test_sessions ts
               where ts.user_id=auth.uid() and ts.done_at is null and ts.key=p_activity and ts.kind in ('lesson','unit','exam'))
       and v_text ~* '(answer|solution|solve|الإجابة|الاجابة|الجواب|الحل|حل)'
    then
      return jsonb_build_object('ok',false,'reason','no_answers',
        'hint','مش هديك إجابة تمرين لسه محلتوش. جرّب، وبعد ما تسلّم أنا أشرحلك.');
    end if;
    v_ctx := app.bot_lesson_context(auth.uid(), p_activity);
  else
    v_ctx := jsonb_build_object('mode','free');
  end if;

  -- approved answers first: no model call, and it does not touch the daily limit.
  select * into v_ans from app.bot_answers where key=v_key;
  if found then
    update app.bot_answers set uses=uses+1 where key=v_key;
    insert into app.bot_messages(user_id,mode,role,body,provider) values
      (auth.uid(),p_mode,'user',v_text,null),
      (auth.uid(),p_mode,'bot',v_ans.answer_ar,'cache');
    insert into app.bot_usage(user_id,day,mode,status,provider,closed_at)
      values(auth.uid(),(now() at time zone 'utc')::date,p_mode,'cached','cache',now());
    return jsonb_build_object('ok',true,'action','answer','answer',v_ans.answer_ar,'answer_en',v_ans.answer_en,
      'text',v_text,'kids',v_band='u15','limit',v_limit,'used',app.bot_used(auth.uid()));
  end if;

  -- a dead request must not block the student for long
  update app.bot_usage set status='failed', closed_at=now()
   where user_id=auth.uid() and status='reserved' and created_at < now() - interval '2 minutes';
  v_used := app.bot_used(auth.uid());
  if v_used >= v_limit then
    return jsonb_build_object('ok',false,'reason','limit','limit',v_limit,'used',v_used);
  end if;
  begin
    insert into app.bot_usage(user_id,day,mode,status,qtext)
      values(auth.uid(),(now() at time zone 'utc')::date,p_mode,'reserved',v_text) returning id into v_usage;
  exception when unique_violation then
    return jsonb_build_object('ok',false,'reason','busy');
  end;
  return jsonb_build_object('ok',true,'action','model','usage',v_usage,'text',v_text,'context',v_ctx,
    'kids',v_band='u15','limit',v_limit,'used',v_used,
    'max_tokens',app.setting_text('bot_max_tokens','400')::int,
    -- the chain the gateway may use: names, endpoints and env var names only. The keys themselves live in the server env.
    'chain',coalesce((select jsonb_agg(jsonb_build_object('name',p.name,'base_url',p.base_url,'model',p.model,'key_env',p.key_env) order by p.ord)
      from app.bot_providers p where p.enabled),'[]'::jsonb));
end $$;

create or replace function api.bot_finish(p_usage uuid, p_answer text, p_provider text, p_tokens int default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u app.bot_usage;
begin
  perform app.rate_limit('bot_finish', 20);
  select * into u from app.bot_usage where id=p_usage and user_id=auth.uid() and status='reserved';
  if not found then raise exception 'unknown request' using errcode='22023'; end if;
  if u.created_at < now() - interval '10 minutes' then raise exception 'request expired' using errcode='22023'; end if;
  if p_answer is null or char_length(trim(p_answer)) < 1 or char_length(p_answer) > 4000 then raise exception 'bad answer' using errcode='22023'; end if;
  if p_provider is null or p_provider !~ '^[a-z]{3,20}$' then raise exception 'bad provider' using errcode='22023'; end if;
  update app.bot_usage set status='consumed', provider=p_provider, tokens=greatest(coalesce(p_tokens,0),0), closed_at=now() where id=p_usage;
  insert into app.bot_messages(user_id,mode,role,body,provider) values(u.user_id,u.mode,'user',coalesce(u.qtext,''),null);
  insert into app.bot_messages(user_id,mode,role,body,provider,tokens)
    values(u.user_id,u.mode,'bot',trim(p_answer),p_provider,greatest(coalesce(p_tokens,0),0));
  return jsonb_build_object('ok',true,'used',app.bot_used(u.user_id),'limit',app.bot_daily_limit(app.age_band(u.user_id)));
end $$;

create or replace function api.bot_fail(p_usage uuid, p_reason text default 'provider_error') returns jsonb language plpgsql security definer set search_path='' as $$
declare u app.bot_usage; v_band text; v_gap boolean := false;
begin
  perform app.rate_limit('bot_fail', 20);
  if p_reason is null or p_reason not in ('provider_error','no_answer') then raise exception 'bad reason' using errcode='22023'; end if;
  select * into u from app.bot_usage where id=p_usage and user_id=auth.uid() and status='reserved';
  if not found then raise exception 'unknown request' using errcode='22023'; end if;
  update app.bot_usage set status='failed', closed_at=now() where id=p_usage;
  v_band := app.age_band(auth.uid());
  if coalesce(u.qtext,'') <> '' then v_gap := app.add_gap(u.qtext, v_band); end if;
  return jsonb_build_object('ok',true,'gap',v_gap,'used',app.bot_used(auth.uid()),'limit',app.bot_daily_limit(v_band));
end $$;

create or replace function api.bot_history(p_limit int default 30) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform app.rate_limit('bot_history', 40);
  if p_limit is null or p_limit < 1 or p_limit > 100 then raise exception 'bad limit' using errcode='22023'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('role',x.role,'body',x.body,'provider',x.provider,'mode',x.mode,'at',x.created_at) order by x.created_at)
    from (select * from app.bot_messages where user_id=auth.uid() order by created_at desc limit p_limit) x), '[]'::jsonb);
end $$;

-- ---------- owner functions (owner + second factor) ----------
create or replace function api.admin_bot_settings() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_settings', 60);
  return jsonb_build_object(
    'enabled', app.setting_text('bot_enabled','0'),
    'daily_adult', app.setting_text('bot_daily_adult','30'),
    'daily_minor', app.setting_text('bot_daily_minor','30'),
    'daily_kids', app.setting_text('bot_daily_kids','15'),
    'max_tokens', app.setting_text('bot_max_tokens','400'),
    'gap_keep_days', app.setting_text('bot_gap_keep_days','90'),
    'providers', coalesce((select jsonb_agg(jsonb_build_object('name',p.name,'base_url',p.base_url,'model',p.model,
        'key_env',p.key_env,'ord',p.ord,'enabled',p.enabled) order by p.ord)
      from app.bot_providers p),'[]'::jsonb),
    'needs_model', not exists(select 1 from app.bot_providers p where p.enabled and p.model <> ''));
end $$;

create or replace function api.admin_bot_provider_set(p_name text, p_model text, p_ord int default 100, p_enabled boolean default true) returns void language plpgsql security definer set search_path='' as $$
declare p app.bot_providers;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_provider', 30);
  select * into p from app.bot_providers where name=p_name;
  if not found then raise exception 'unknown provider' using errcode='22023'; end if;
  if p_model is not null and p_model <> '' then
    if char_length(p_model) > 80 or p_model !~ '^[A-Za-z0-9._:/-]+$' then raise exception 'bad model id' using errcode='22023'; end if;
    -- the approved rule: free models only. OpenRouter marks them with :free, and nothing else is allowed.
    if p_name='openrouter' and right(p_model,5) <> ':free' then raise exception 'paid model refused' using errcode='22023'; end if;
  end if;
  update app.bot_providers set model=coalesce(p_model,''), ord=coalesce(p_ord,ord), enabled=coalesce(p_enabled,enabled),
    updated_by=auth.uid(), updated_at=now() where name=p_name;
  perform app.log_bot(auth.uid(),'provider_set',p_name||' '||coalesce(p_model,''));
end $$;

create or replace function api.admin_bot_answers(p_search text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_answers', 60);
  return coalesce((select jsonb_agg(jsonb_build_object('key',a.key,'question',a.question,'answer_ar',a.answer_ar,
      'answer_en',a.answer_en,'uses',a.uses,'source',a.source,'approved_at',a.approved_at) order by a.approved_at desc)
    from (select * from app.bot_answers
           where p_search is null or p_search='' or question ilike '%'||p_search||'%' or answer_ar ilike '%'||p_search||'%'
           order by approved_at desc limit 100) a),'[]'::jsonb);
end $$;

create or replace function api.admin_bot_answer_approve(p_question text, p_answer_ar text, p_answer_en text default null, p_source text default 'owner') returns text language plpgsql security definer set search_path='' as $$
declare v_key text;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_approve', 60);
  if p_question is null or char_length(trim(p_question)) < 2 then raise exception 'bad question' using errcode='22023'; end if;
  if p_answer_ar is null or char_length(trim(p_answer_ar)) < 2 or char_length(p_answer_ar) > 2000 then raise exception 'bad answer' using errcode='22023'; end if;
  if p_answer_en is not null and char_length(p_answer_en) > 2000 then raise exception 'bad answer' using errcode='22023'; end if;
  if p_source not in ('owner','gap') then raise exception 'bad source' using errcode='22023'; end if;
  v_key := app.bot_key(p_question);
  if v_key='' then raise exception 'bad question' using errcode='22023'; end if;
  insert into app.bot_answers(key,question,answer_ar,answer_en,approved_by,source)
    values(v_key,left(trim(p_question),300),trim(p_answer_ar),p_answer_en,auth.uid(),p_source)
    on conflict(key) do update set question=excluded.question, answer_ar=excluded.answer_ar, answer_en=excluded.answer_en,
      approved_by=auth.uid(), approved_at=now(), source=excluded.source;
  perform app.log_bot(auth.uid(),'answer_approved',v_key);
  return v_key;
end $$;

create or replace function api.admin_bot_answer_delete(p_key text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_answer_del', 60);
  delete from app.bot_answers where key=p_key;
  perform app.log_bot(auth.uid(),'answer_deleted',p_key);
end $$;

create or replace function api.admin_bot_gaps() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_gaps', 60);
  -- sweep first: a question that nobody answered inside the keep window is deleted, not kept forever
  update app.bot_gaps set status='deleted', decided_at=now() where status='new' and expires_at < now();
  return coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'question',g.question,'age_band',g.age_band,
      'times',g.times,'asked_at',g.asked_at,'expires_at',g.expires_at,'draft',g.draft,
      'days_left',greatest(0,ceil(extract(epoch from (g.expires_at-now()))/86400)::int)) order by g.asked_at desc)
    from (select * from app.bot_gaps where status='new' order by asked_at desc limit 100) g),'[]'::jsonb);
end $$;

create or replace function api.admin_bot_gap_draft(p_id uuid, p_draft text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_gap_draft', 60);
  if p_draft is not null and char_length(p_draft) > 2000 then raise exception 'draft too long' using errcode='22023'; end if;
  update app.bot_gaps set draft=p_draft where id=p_id and status='new';
  if not found then raise exception 'unknown gap' using errcode='22023'; end if;
end $$;

-- approving a gap creates the approved answer (the memory) and closes the gap; the asker is never notified, he is anonymous.
create or replace function api.admin_bot_gap_approve(p_id uuid, p_answer_ar text, p_answer_en text default null) returns text language plpgsql security definer set search_path='' as $$
declare g app.bot_gaps; v_key text;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_gap_approve', 60);
  if p_answer_ar is null or char_length(trim(p_answer_ar)) < 2 or char_length(p_answer_ar) > 2000 then raise exception 'bad answer' using errcode='22023'; end if;
  select * into g from app.bot_gaps where id=p_id and status='new';
  if not found then raise exception 'unknown gap' using errcode='22023'; end if;
  insert into app.bot_answers(key,question,answer_ar,answer_en,approved_by,source)
    values(g.key,g.question,trim(p_answer_ar),p_answer_en,auth.uid(),'gap')
    on conflict(key) do update set answer_ar=excluded.answer_ar, answer_en=excluded.answer_en,
      approved_by=auth.uid(), approved_at=now(), source='gap';
  update app.bot_gaps set status='answered', decided_by=auth.uid(), decided_at=now() where id=p_id;
  v_key := g.key;
  perform app.log_bot(auth.uid(),'gap_approved',v_key);
  return v_key;
end $$;

create or replace function api.admin_bot_gap_delete(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_gap_delete', 60);
  update app.bot_gaps set status='deleted', decided_by=auth.uid(), decided_at=now() where id=p_id and status='new';
  if not found then raise exception 'unknown gap' using errcode='22023'; end if;
  perform app.log_bot(auth.uid(),'gap_deleted',p_id::text);
end $$;

create or replace function api.admin_bot_usage(p_days int default 14) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_bot_usage', 60);
  if p_days is null or p_days < 1 or p_days > 90 then raise exception 'bad range' using errcode='22023'; end if;
  return jsonb_build_object(
    'days', coalesce((select jsonb_agg(jsonb_build_object('day',d.day,'model_calls',d.calls,'cache_hits',d.cache,'failed',d.failed) order by d.day desc)
      from (select day,
              count(*) filter (where status='consumed') as calls,
              count(*) filter (where status='cached') as cache,
              count(*) filter (where status='failed') as failed
            from app.bot_usage where day >= (now() at time zone 'utc')::date - p_days
            group by day) d),'[]'::jsonb),
    'providers', coalesce((select jsonb_agg(jsonb_build_object('provider',provider,'calls',calls) order by calls desc)
      from (select provider,count(*) as calls from app.bot_usage
             where status='consumed' and day >= (now() at time zone 'utc')::date - p_days group by provider) p),'[]'::jsonb),
    'gaps_new', (select count(*) from app.bot_gaps where status='new'),
    'answers_approved', (select count(*) from app.bot_answers),
    'today_calls', (select count(*) from app.bot_usage where day=(now() at time zone 'utc')::date and status='consumed')
  );
end $$;

-- ---------- the settings whitelist, widened (this body supersedes the one in 006) ----------
create or replace function api.admin_set_setting_text(p_key text, p_value text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  if p_key='pay_wallet_number' and p_value !~ '^01[0-9]{9}$' then raise exception 'bad wallet number' using errcode='22023'; end if;
  if p_key='pay_enabled' and p_value not in ('0','1') then raise exception 'bad switch' using errcode='22023'; end if;
  if p_key='receipt_keep_days_after_view' and (p_value !~ '^[0-9]{1,4}$' or p_value::int < 1 or p_value::int > 3650) then raise exception 'bad retention' using errcode='22023'; end if;
  if p_key='pay_review_hours' and (p_value !~ '^[0-9]{1,3}$' or p_value::int < 1 or p_value::int > 720) then raise exception 'bad review hours' using errcode='22023'; end if;
  if p_key='bot_enabled' and p_value not in ('0','1') then raise exception 'bad switch' using errcode='22023'; end if;
  if p_key in ('bot_daily_adult','bot_daily_minor','bot_daily_kids') and (p_value !~ '^[0-9]{1,3}$' or p_value::int < 1 or p_value::int > 200) then raise exception 'bad daily limit' using errcode='22023'; end if;
  if p_key='bot_max_tokens' and (p_value !~ '^[0-9]{1,4}$' or p_value::int < 50 or p_value::int > 1200) then raise exception 'bad max tokens' using errcode='22023'; end if;
  if p_key='bot_gap_keep_days' and (p_value !~ '^[0-9]{1,3}$' or p_value::int < 1 or p_value::int > 365) then raise exception 'bad keep window' using errcode='22023'; end if;
  if p_key='bot_support_hint' and char_length(p_value) > 300 then raise exception 'hint too long' using errcode='22023'; end if;
  if p_key not in ('pay_wallet_number','pay_instructions_ar','pay_enabled','receipt_keep_days_after_view','support_contact','pay_review_hours',
                   'bot_enabled','bot_daily_adult','bot_daily_minor','bot_daily_kids','bot_max_tokens','bot_gap_keep_days','bot_support_hint')
  then raise exception 'bad setting' using errcode='22023'; end if;
  insert into app.settings_text(key,value,updated_by,updated_at) values(p_key,p_value,auth.uid(),now())
    on conflict(key) do update set value=excluded.value, updated_by=excluded.updated_by, updated_at=now();
  if p_key like 'bot_%' then perform app.log_bot(auth.uid(),'setting_changed',p_key); end if;
end $$;

revoke all on all tables in schema app from anon, authenticated;
revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant usage on schema api to authenticated;
grant execute on all functions in schema api to authenticated;
