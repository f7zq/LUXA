-- 090: the robot's four extra capabilities (phase 4). Role-play, a weekly study plan, exam preparation and CV writing.
-- The list of modes is closed and lives here: the browser can only ask for one of them, and the instruction the model
-- gets for each mode is built on the server, so nothing about the behaviour can be changed from the page.
alter table app.bot_messages drop constraint if exists bot_messages_mode_check;
alter table app.bot_messages add constraint bot_messages_mode_check
  check (mode in ('lesson','free','roleplay','plan','exam','cv'));
alter table app.bot_usage drop constraint if exists bot_usage_mode_check;
alter table app.bot_usage add constraint bot_usage_mode_check
  check (mode in ('lesson','free','roleplay','plan','exam','cv'));

-- the instruction for one mode, or an empty string for the plain modes. English because the system turn is English.
create or replace function app.bot_mode_instruction(p_mode text) returns text language sql immutable set search_path='' as $$
  select case p_mode
    when 'roleplay' then 'Role-play mode: the student picked a real-life scene. Stay in character as the other person, in English at the student''s level, one or two short lines per turn, and end every turn with a question so the scene keeps going. If the student writes in Arabic, give the English line they need with a one-line explanation, then continue the scene. After five turns, add one short note about the biggest mistake to fix.'
    when 'plan' then 'Weekly study plan mode: use the level, streak, current unit and weak skills given below. Write a seven-day plan, one short line per day with the day name, what to practise and for how long. Seven lines at most, plain text, then ask which day the student will start.'
    when 'exam' then 'Exam preparation mode: build a short revision drill for the current unit. Ask five questions one at a time, easiest first, and wait for the answer before the next one. Correct briefly, keep the score, and at the end name the one point to review before the exam.'
    when 'cv' then 'CV writing mode: help the student write an English CV. Ask for missing details one question at a time and never invent them. Give the CV as plain text sections: name, contact, summary, experience, education, skills. Keep every line short and in English the student can defend in an interview.'
    else '' end
$$;

-- what the student's own record says, so a plan or a drill is about their real position and not a generic list.
create or replace function app.bot_mode_context(p_user uuid, p_mode text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_level text; v_streak int; v_unit text; v_weak jsonb; v_scores jsonb;
begin
  if p_mode not in ('roleplay','plan','exam','cv') then return '{}'::jsonb; end if;
  v_level := app.my_level(p_user);
  v_streak := app.streak_of(p_user, false);
  select a.unit into v_unit from app.learn_path a
   where a.level = v_level and not exists(select 1 from app.learn_progress pr where pr.user_id=p_user and pr.activity_id=a.activity_id and pr.done_at is not null)
   order by a.path_order limit 1;
  select coalesce(jsonb_agg(x.skill order by x.consec_bad desc), '[]'::jsonb) into v_weak
    from (select skill, consec_bad from app.skill_points where user_id=p_user and coalesce(consec_bad,0) > 0 order by consec_bad desc limit 2) x;
  select coalesce(jsonb_agg(jsonb_build_object('kind',s.kind,'score',s.score) order by s.done_at desc), '[]'::jsonb) into v_scores
    from (select kind, score, done_at from app.test_sessions where user_id=p_user and done_at is not null order by done_at desc limit 3) s;
  return jsonb_build_object('level', v_level, 'streak', v_streak, 'unit', coalesce(v_unit,''),
    'weak', v_weak, 'recent', v_scores, 'instruction', app.bot_mode_instruction(p_mode));
end $$;

-- the student side: the same entry point, now with the four modes and the server-built instruction in the context.
create or replace function api.bot_begin(p_mode text, p_activity text default null, p_text text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_band text; v_limit int; v_used int; v_text text; v_key text; v_ans app.bot_answers;
        v_usage uuid; v_ctx jsonb;
begin
  perform app.rate_limit('bot_begin', 20);
  if p_mode is null or p_mode not in ('lesson','free','roleplay','plan','exam','cv') then raise exception 'bad mode' using errcode='22023'; end if;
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
    if exists(select 1 from app.test_sessions ts
               where ts.user_id=auth.uid() and ts.done_at is null and ts.key=p_activity and ts.kind in ('lesson','unit','exam'))
       and v_text ~* '(answer|solution|solve|الإجابة|الاجابة|الجواب|الحل|حل)'
    then
      return jsonb_build_object('ok',false,'reason','no_answers',
        'hint','مش هديك إجابة تمرين لسه محلتوش. جرّب، وبعد ما تسلّم أنا أشرحلك.');
    end if;
    v_ctx := app.bot_lesson_context(auth.uid(), p_activity);
  else
    v_ctx := jsonb_build_object('mode', p_mode) || app.bot_mode_context(auth.uid(), p_mode);
  end if;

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
    'chain',coalesce((select jsonb_agg(jsonb_build_object('name',p.name,'base_url',p.base_url,'model',p.model,'key_env',p.key_env) order by p.ord)
      from app.bot_providers p where p.enabled),'[]'::jsonb));
end $$;

create or replace function api.bot_config() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_band text; v_limit int; v_used int; v_on boolean;
begin
  perform app.rate_limit('bot_config', 30);
  v_on := app.setting_text('bot_enabled','0')='1';
  v_band := app.age_band(auth.uid());
  v_limit := app.bot_daily_limit(v_band);
  v_used := app.bot_used(auth.uid());
  return jsonb_build_object('enabled',v_on,'band',v_band,'kids',v_band='u15','limit',v_limit,'used',v_used,
    'left',greatest(v_limit-v_used,0),'modes',jsonb_build_array('lesson','free','roleplay','plan','exam','cv'),
    'notice',case when v_on then '' else 'البوت متوقف مؤقتًا.' end);
end $$;

revoke all on function app.bot_mode_instruction(text), app.bot_mode_context(uuid,text) from public, anon;
grant execute on function api.bot_begin(text,text,text), api.bot_config() to authenticated;
notify pgrst, 'reload schema';
