-- 161: server-authoritative 90-day learning journey. The plan remains unpublished until the owner
-- maps and validates all 90 days; this avoids arbitrarily batching existing activities.
create table if not exists app.curriculum_plan (
  id boolean primary key default true check (id),
  published boolean not null default false,
  published_at timestamptz,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into app.curriculum_plan(id,published) values(true,false) on conflict(id) do nothing;

create table if not exists app.curriculum_day_items (
  day_no int not null check (day_no between 1 and 90),
  activity_id text not null unique references app.learn_path(activity_id),
  sort_order int not null default 1 check (sort_order between 1 and 100),
  required boolean not null default true,
  primary key(day_no,activity_id)
);
create index if not exists curriculum_day_items_order_idx on app.curriculum_day_items(day_no,sort_order);

create table if not exists app.curriculum_enrollment (
  user_id uuid primary key references auth.users(id) on delete cascade,
  started_on date not null default (now() at time zone 'Africa/Cairo')::date,
  created_at timestamptz not null default now()
);
create table if not exists app.curriculum_day_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  day_no int not null check (day_no between 1 and 90),
  score int not null check (score between 0 and 100),
  passed_at timestamptz not null default now(),
  primary key(user_id,day_no)
);

alter table app.curriculum_plan enable row level security;
alter table app.curriculum_day_items enable row level security;
alter table app.curriculum_enrollment enable row level security;
alter table app.curriculum_day_progress enable row level security;
revoke all on app.curriculum_plan,app.curriculum_day_items,app.curriculum_enrollment,app.curriculum_day_progress from public,anon,authenticated;


create or replace function app.curriculum_current_day(p_user uuid) returns int
language sql stable security definer set search_path='' as $$
  select coalesce((select d.n from generate_series(1,90) d(n)
    where not exists(select 1 from app.curriculum_day_progress done where done.user_id=p_user and done.day_no=d.n)
      and not exists(select 1 from generate_series(1,d.n-1) prior(n)
        where not exists(select 1 from app.curriculum_day_progress dp where dp.user_id=p_user and dp.day_no=prior.n))
    order by d.n limit 1),91)
$$;

create or replace function app.curriculum_day_available(p_user uuid,p_day int) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from app.curriculum_enrollment en
    where en.user_id=p_user and p_day between 1 and 90
      and p_day <= greatest(1,least(90,((now() at time zone 'Africa/Cairo')::date-en.started_on+1)))
      and (p_day=1 or exists(select 1 from app.curriculum_day_progress prev where prev.user_id=p_user and prev.day_no=p_day-1
        and (prev.passed_at at time zone 'Africa/Cairo')::date < (now() at time zone 'Africa/Cairo')::date)))
$$;

create or replace function app.curriculum_active() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select published from app.curriculum_plan where id=true),false)
$$;

-- Preserve the legacy level/unit gates before publication; after publication, the day map is the authority and prerequisite links remain enforced.
create or replace function app.activity_open(p_user uuid,p_activity text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from app.learn_path a
    where a.activity_id=p_activity
      and (a.requires is null or exists(select 1 from app.learn_progress pr where pr.user_id=p_user and pr.activity_id=a.requires and pr.done_at is not null))
      and (
        (not app.curriculum_active()
          and app.level_ord(a.level) <= app.level_ord(app.my_level(p_user))
          and not exists(
            select 1 from (select distinct unit from app.learn_path x where x.level=a.level and x.path_order < (select min(path_order) from app.learn_path y where y.level=a.level and y.unit=a.unit)) earlier
            where not exists(select 1 from app.unit_passed up where up.user_id=p_user and up.level=a.level and up.unit=earlier.unit)
          )
        )
        or
        (app.curriculum_active() and (
          exists(select 1 from app.learn_progress done where done.user_id=p_user and done.activity_id=a.activity_id and done.done_at is not null)
          or exists(select 1 from app.curriculum_day_items di
            where di.activity_id=a.activity_id and di.day_no<=app.curriculum_current_day(p_user)
              and app.curriculum_day_available(p_user,di.day_no))
        ))
      )
  )
$$;

create or replace function api.admin_curriculum_day_set(p_day int,p_activity_ids text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_count int;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_curriculum_day_set',30);
  if app.curriculum_active() or exists(select 1 from app.curriculum_enrollment) then raise exception 'curriculum already enrolled or published; mappings are frozen' using errcode='55000'; end if;
  if p_day is null or p_day not between 1 and 90 or p_activity_ids is null or cardinality(p_activity_ids)<1 or cardinality(p_activity_ids)>20 then
    raise exception 'invalid day mapping' using errcode='22023';
  end if;
  if exists(select 1 from unnest(p_activity_ids) x group by x having count(*)>1) then raise exception 'duplicate activity' using errcode='22023'; end if;
  if exists(select 1 from unnest(p_activity_ids) x where not exists(select 1 from app.learn_path a where a.activity_id=x)) then
    raise exception 'unknown activity' using errcode='22023'; end if;
  if exists(select 1 from unnest(p_activity_ids) x join app.curriculum_day_items d on d.activity_id=x and d.day_no<>p_day) then
    raise exception 'activity already assigned' using errcode='23505'; end if;
  delete from app.curriculum_day_items where day_no=p_day;
  insert into app.curriculum_day_items(day_no,activity_id,sort_order,required)
    select p_day,x,ord::int,true from unnest(p_activity_ids) with ordinality e(x,ord);
  select count(*) into v_count from app.curriculum_day_items where day_no=p_day;
  return jsonb_build_object('day',p_day,'activities',v_count);
end $$;

create or replace function api.admin_curriculum_publish(p_publish boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_missing int; v_bad int;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_curriculum_publish',5);
  if p_publish then
    select count(*) into v_missing from generate_series(1,90) d(n)
      where not exists(select 1 from app.curriculum_day_items i where i.day_no=d.n);
    if v_missing>0 then raise exception 'all 90 days must have activities' using errcode='22023'; end if;
    select count(*) into v_bad from generate_series(1,90) d(n)
      where (select count(*) from app.question_pool(null,null,null) q
        join app.curriculum_day_items i on i.activity_id=q.item_id where i.day_no=d.n)<5;
    if v_bad>0 then raise exception 'each day needs enough assessment material' using errcode='22023'; end if;
    if exists(select 1 from app.curriculum_day_items i join app.learn_path a on a.activity_id=i.activity_id
      where a.requires is not null and not exists(select 1 from app.curriculum_day_items prev where prev.activity_id=a.requires and prev.day_no<=i.day_no)) then
      raise exception 'map every prerequisite activity on the same or an earlier day' using errcode='22023';
    end if;
  end if;
  if not p_publish and exists(select 1 from app.curriculum_enrollment) then raise exception 'cannot disable after learner enrolment; use an approved maintenance window' using errcode='55000'; end if;
  update app.curriculum_plan set published=p_publish,published_at=case when p_publish then now() else null end,
    updated_by=auth.uid(),updated_at=now() where id=true;
  return jsonb_build_object('published',p_publish,'days', (select count(distinct day_no) from app.curriculum_day_items));
end $$;

create or replace function api.curriculum_today()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_start date; v_day int; v_passed int; v_items jsonb; v_published boolean;
begin
  select published into v_published from app.curriculum_plan where id=true;
  if not coalesce(v_published,false) then return jsonb_build_object('active',false,'reason','plan_not_published'); end if;
  insert into app.curriculum_enrollment(user_id) values(auth.uid()) on conflict(user_id) do nothing;
  select started_on into v_start from app.curriculum_enrollment where user_id=auth.uid();
  v_day := app.curriculum_current_day(auth.uid());
  select count(*) into v_passed from app.curriculum_day_progress where user_id=auth.uid();
  select coalesce(jsonb_agg(jsonb_build_object('activity_id',i.activity_id,'title',coalesce(c.payload->>'title_ar',c.payload->>'title',i.activity_id),
      'done',exists(select 1 from app.learn_progress p where p.user_id=auth.uid() and p.activity_id=i.activity_id and p.done_at is not null)) order by i.sort_order),'[]'::jsonb)
    into v_items from app.curriculum_day_items i join app.learn_content c on c.item_id=i.activity_id where i.day_no=v_day;
  return jsonb_build_object('active',true,'started_on',v_start,'day',v_day,'passed_days',v_passed,
    'passed_today',exists(select 1 from app.curriculum_day_progress where user_id=auth.uid() and day_no=v_day),
    'available',app.curriculum_day_available(auth.uid(),v_day),
    'can_start_test',app.curriculum_day_available(auth.uid(),v_day) and not exists(select 1 from app.curriculum_day_items i where i.day_no=v_day and i.required
      and not exists(select 1 from app.learn_progress p where p.user_id=auth.uid() and p.activity_id=i.activity_id and p.done_at is not null)),
    'items',v_items,
    'next_unlock_at',(((now() at time zone 'Africa/Cairo')::date+1)::timestamp at time zone 'Africa/Cairo'));
end $$;

create or replace function api.curriculum_day_view(p_day int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_day int;
begin
  if not app.curriculum_active() then raise exception 'curriculum unavailable' using errcode='55000'; end if;
  insert into app.curriculum_enrollment(user_id) values(auth.uid()) on conflict(user_id) do nothing;
  v_day:=app.curriculum_current_day(auth.uid());
  if p_day is null or p_day<1 or p_day>90 or p_day>v_day then raise exception 'future day locked' using errcode='42501'; end if;
  if p_day<v_day and not exists(select 1 from app.curriculum_day_progress where user_id=auth.uid() and day_no=p_day) then
    raise exception 'previous day not completed' using errcode='42501'; end if;
  return jsonb_build_object('day',p_day,'current_day',v_day,'passed',exists(select 1 from app.curriculum_day_progress where user_id=auth.uid() and day_no=p_day),
    'available',app.curriculum_day_available(auth.uid(),p_day),
    'can_start_test',p_day=v_day and app.curriculum_day_available(auth.uid(),p_day) and not exists(select 1 from app.curriculum_day_items i where i.day_no=p_day and i.required
      and not exists(select 1 from app.learn_progress p where p.user_id=auth.uid() and p.activity_id=i.activity_id and p.done_at is not null)),
    'items',coalesce((select jsonb_agg(jsonb_build_object('activity_id',i.activity_id,'title',coalesce(c.payload->>'title_ar',c.payload->>'title',c.payload->>'word',i.activity_id),
      'done',exists(select 1 from app.learn_progress p where p.user_id=auth.uid() and p.activity_id=i.activity_id and p.done_at is not null),
      'open',app.activity_open(auth.uid(),i.activity_id)) order by i.sort_order)
      from app.curriculum_day_items i join app.learn_content c on c.item_id=i.activity_id where i.day_no=p_day),'[]'::jsonb));
end $$;

create or replace function api.curriculum_day_start()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_day int; v_start date; v_q jsonb;
begin
  if not app.curriculum_active() then raise exception 'curriculum unavailable' using errcode='55000'; end if;
  insert into app.curriculum_enrollment(user_id) values(auth.uid()) on conflict(user_id) do nothing;
  select started_on into v_start from app.curriculum_enrollment where user_id=auth.uid();
  v_day:=app.curriculum_current_day(auth.uid());
  if v_day>90 then raise exception 'curriculum completed' using errcode='55000'; end if;
  if not app.curriculum_day_available(auth.uid(),v_day) then raise exception 'next day unlocks at Cairo midnight' using errcode='42501'; end if;
  if exists(select 1 from app.curriculum_day_progress where user_id=auth.uid() and day_no=v_day) then raise exception 'day already passed' using errcode='55000'; end if;
  if exists(select 1 from generate_series(1,v_day-1) d(n) where not exists(select 1 from app.curriculum_day_progress p where p.user_id=auth.uid() and p.day_no=d.n)) then
    raise exception 'previous day not passed' using errcode='42501'; end if;
  if exists(select 1 from app.curriculum_day_items i where i.day_no=v_day and i.required
    and not exists(select 1 from app.learn_progress p where p.user_id=auth.uid() and p.activity_id=i.activity_id and p.done_at is not null)) then
    raise exception 'finish today activities first' using errcode='42501'; end if;
  select coalesce(jsonb_agg(q order by random()),'[]'::jsonb) into v_q from (
    select app.build_question(c.item_id,
      case when c.ctype='vocabulary' then (app.qtypes(c))[1+floor(random()*array_length(app.qtypes(c),1))::int] else null end,
      case when c.ctype='vocabulary' then null else e.n::int end,false) q
    from app.curriculum_day_items i join app.learn_content c on c.item_id=i.activity_id
    left join lateral jsonb_array_elements(c.payload->'questions') with ordinality e(q,n) on c.ctype<>'vocabulary'
    where i.day_no=v_day order by random() limit 10
  ) pool;
  if jsonb_array_length(v_q)<5 then raise exception 'insufficient assessment questions' using errcode='22023'; end if;
  return app.open_session('curriculum_day',v_day::text,v_q);
end $$;

create or replace function api.curriculum_day_submit(p_session uuid,p_answers jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_s record; v_review jsonb; v_total int; v_right int; v_pct int; v_day int; v_start date;
begin
  select * into v_s from app.test_sessions where id=p_session and user_id=auth.uid() and kind='curriculum_day' and done_at is null for update;
  if not found then raise exception 'unknown session' using errcode='22023'; end if;
  v_day:=v_s.key::int;
  insert into app.curriculum_enrollment(user_id) values(auth.uid()) on conflict(user_id) do nothing;
  select started_on into v_start from app.curriculum_enrollment where user_id=auth.uid();
  if v_day<>app.curriculum_current_day(auth.uid()) then raise exception 'day is not currently available' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',q->>'id','item',q->>'item','q',q->>'q','answer',q->>'answer','explanation',q->>'explanation',
    'given',p_answers->>(q->>'id'),'ok',coalesce(case when coalesce((q->>'typed')::boolean,false) then app.norm(q->>'answer')=app.norm(p_answers->>(q->>'id')) else q->>'answer'=p_answers->>(q->>'id') end,false))),'[]')
    into v_review from jsonb_array_elements(v_s.questions) q;
  select count(*),count(*) filter(where (r->>'ok')::boolean) into v_total,v_right from jsonb_array_elements(v_review) r;
  v_pct:=round(v_right*100.0/nullif(v_total,0));
  update app.test_sessions set done_at=now(),score=v_pct,missed=(select coalesce(jsonb_agg(r->>'id'),'[]') from jsonb_array_elements(v_review) r where not (r->>'ok')::boolean) where id=p_session;
  insert into app.mistakes(user_id,item_id,kind,qtype,given)
    select auth.uid(),r->>'item','curriculum_day',split_part(r->>'id','#',2),r->>'given' from jsonb_array_elements(v_review) r where not (r->>'ok')::boolean;
  perform app.bump_skill(auth.uid(),(select ctype from app.learn_content where item_id=r->>'item'),(r->>'ok')::boolean) from jsonb_array_elements(v_review) r;
  if v_pct>=80 then
    insert into app.curriculum_day_progress(user_id,day_no,score) values(auth.uid(),v_day,v_pct)
      on conflict(user_id,day_no) do update set score=greatest(app.curriculum_day_progress.score,excluded.score),passed_at=now();
  end if;
  return jsonb_build_object('day',v_day,'score',v_pct,'passed',v_pct>=80,'required_score',80,'review',v_review);
end $$;

alter table app.test_sessions drop constraint if exists test_sessions_kind_check;
alter table app.test_sessions add constraint test_sessions_kind_check check (kind in ('lesson','unit','exam','placement','retry','practice','curriculum_day'));

-- Prevent the legacy generic submit endpoint from treating a daily assessment as a placement test.
do $$ begin
  if to_regprocedure('api.test_submit_legacy(uuid,jsonb)') is null then
    alter function api.test_submit(uuid,jsonb) rename to test_submit_legacy;
  end if;
end $$;
create or replace function api.test_submit(p_session uuid,p_answers jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from app.test_sessions where id=p_session and user_id=auth.uid() and kind='curriculum_day') then
    raise exception 'use curriculum_day_submit for daily assessments' using errcode='22023';
  end if;
  return api.test_submit_legacy(p_session,p_answers);
end $$;
revoke all on function api.test_submit_legacy(uuid,jsonb) from public,anon,authenticated;
revoke all on function api.test_submit(uuid,jsonb) from public,anon;
grant execute on function api.test_submit(uuid,jsonb) to authenticated;

create or replace function api.admin_curriculum_status()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  return jsonb_build_object(
    'published',app.curriculum_active(),
    'enrolled', (select count(*) from app.curriculum_enrollment),
    'assigned_activities',(select count(*) from app.curriculum_day_items),
    'days',coalesce((select jsonb_agg(jsonb_build_object('day',d.n,'count',coalesce(x.n,0)) order by d.n)
      from generate_series(1,90) d(n) left join (select day_no,count(*) n from app.curriculum_day_items group by day_no) x on x.day_no=d.n),'[]'::jsonb)
  );
end $$;

create or replace function api.admin_curriculum_catalogue(p_search text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  return coalesce((select jsonb_agg(jsonb_build_object('activity_id',a.activity_id,'level',a.level,'unit',a.unit,
      'title',coalesce(c.payload->>'title_ar',c.payload->>'title',c.payload->>'word',a.activity_id),
      'question_count',(select count(*) from app.question_pool(null,null,a.activity_id)),
      'assigned_day',(select day_no from app.curriculum_day_items i where i.activity_id=a.activity_id)) order by a.level,a.path_order)
    from (select p.* from app.learn_path p join app.learn_content c on c.item_id=p.activity_id
      where coalesce(p_search,'')='' or p.activity_id ilike '%'||left(p_search,80)||'%' or coalesce(c.payload->>'title','') ilike '%'||left(p_search,80)||'%' or coalesce(c.payload->>'word','') ilike '%'||left(p_search,80)||'%'
      order by app.level_ord(p.level),p.path_order limit 100) a join app.learn_content c on c.item_id=a.activity_id),'[]'::jsonb);
end $$;

create or replace function api.admin_curriculum_day_get(p_day int)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  if p_day not between 1 and 90 then raise exception 'bad day' using errcode='22023'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('activity_id',i.activity_id,'title',coalesce(c.payload->>'title_ar',c.payload->>'title',c.payload->>'word',i.activity_id),'level',a.level,'unit',a.unit) order by i.sort_order)
    from app.curriculum_day_items i join app.learn_path a on a.activity_id=i.activity_id join app.learn_content c on c.item_id=i.activity_id where i.day_no=p_day),'[]'::jsonb);
end $$;

revoke all on function app.curriculum_active(),app.curriculum_current_day(uuid),app.curriculum_day_available(uuid,int) from public,anon,authenticated;
revoke all on function api.admin_curriculum_day_set(int,text[]),api.admin_curriculum_publish(boolean),api.admin_curriculum_status(),api.admin_curriculum_catalogue(text),api.admin_curriculum_day_get(int),api.curriculum_today(),api.curriculum_day_view(int),api.curriculum_day_start(),api.curriculum_day_submit(uuid,jsonb) from public,anon;
grant execute on function api.admin_curriculum_day_set(int,text[]),api.admin_curriculum_publish(boolean),api.admin_curriculum_status(),api.admin_curriculum_catalogue(text),api.admin_curriculum_day_get(int),api.curriculum_today(),api.curriculum_day_view(int),api.curriculum_day_start(),api.curriculum_day_submit(uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
