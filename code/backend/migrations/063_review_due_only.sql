-- 063: review_answer took any word in the bank, due or not. A member could answer the same word right five times in a
-- row and walk it to the top of the ladder in one minute, which is the whole point of a spaced ladder defeated, and it
-- moved the vocabulary counters with it. The answer is now accepted only while the word is actually due; the rung
-- schedule is what decides when it comes back.
create or replace function api.review_answer(p_item text, p_correct boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_gap interval; v_streak int; v_lapses int; v_card jsonb; v_due timestamptz;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('review_answer', 120);
  if p_item is null or char_length(p_item) > 64 then raise exception 'bad item' using errcode='22023'; end if;
  if p_correct is null then raise exception 'bad answer' using errcode='22023'; end if;
  select due_at into v_due from app.word_mastery where user_id=auth.uid() and item_id=p_item;
  if v_due is null then raise exception 'not in your bank' using errcode='22023'; end if;
  if v_due > now() then raise exception 'not due' using errcode='22023'; end if;
  if p_correct then
    update app.word_mastery set streak=least(streak+1,5), updated_at=now() where user_id=auth.uid() and item_id=p_item returning streak into v_streak;
    v_gap := (array[interval '5 minutes', interval '1 day', interval '3 days', interval '7 days', interval '16 days', interval '40 days'])[v_streak+1];
  else
    update app.word_mastery set streak=0, lapses=lapses+1, updated_at=now() where user_id=auth.uid() and item_id=p_item returning streak, lapses into v_streak, v_lapses;
    perform app.log_mistake(auth.uid(), p_item, 'review', null, null);
    if v_lapses >= 4 then
      select jsonb_build_object('word', c.payload->>'word', 'ar', c.payload->>'ar', 'ipa', c.payload->>'ipa',
          'explanation', c.payload->>'ar_expl', 'example', c.payload->'ex'->>'en') into v_card
        from app.learn_content c where c.item_id=p_item;
      update app.word_mastery set due_at=now()+interval '1 day' where user_id=auth.uid() and item_id=p_item;
      perform app.bump_skill(auth.uid(), 'vocabulary', false);
      return jsonb_build_object('streak', 0, 'mastered', false, 'stubborn', true, 'card', v_card, 'due_at', (select due_at from app.word_mastery where user_id=auth.uid() and item_id=p_item));
    end if;
    v_gap := interval '5 minutes';
  end if;
  update app.word_mastery set due_at=now()+v_gap where user_id=auth.uid() and item_id=p_item;
  perform app.bump_skill(auth.uid(), 'vocabulary', p_correct);
  return jsonb_build_object('streak', v_streak, 'mastered', v_streak >= 5, 'stubborn', false, 'due_at', (select due_at from app.word_mastery where user_id=auth.uid() and item_id=p_item));
end $$;
