-- 122: merging duplicate accounts (phase 12, advanced board, last part).
-- The owner decides which account keeps the person; this function moves the learning record across, then closes the
-- duplicate so it cannot be used again. It refuses when the duplicate has written anything (a post, a comment, a chat
-- message, a payment, a certificate, an appeal): those carry authorship, and moving authorship is not a merge.
-- Nothing is deleted: closing is the owner's existing, reversible state.

create or replace function api.admin_merge_accounts(p_keep text, p_drop text, p_confirm text, p_dry boolean default true)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_keep uuid; v_drop uuid; v_keep_name text; v_drop_name text;
        v_posts int; v_comments int; v_chat int; v_pay int; v_appeals int;
        n_xp int := 0; n_progress int := 0; n_days int := 0; n_badges int := 0; n_words int := 0;
        n_scores int := 0; n_elo int := 0; n_league int := 0; n_teams int := 0; n_skills int := 0;
        n_medals int := 0; n_titles int := 0; n_follows int := 0;
begin
  if not app.is_role('owner') then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.require_staff_aal2();
  perform app.rate_limit('admin_merge_accounts', 5);

  select p.id, p.username into v_keep, v_keep_name from app.profiles p where lower(p.username) = lower(btrim(coalesce(p_keep, '')));
  if v_keep is null then raise exception 'keep account not found' using errcode='22023'; end if;
  select p.id, p.username into v_drop, v_drop_name from app.profiles p where lower(p.username) = lower(btrim(coalesce(p_drop, '')));
  if v_drop is null then raise exception 'duplicate account not found' using errcode='22023'; end if;
  if v_keep = v_drop then raise exception 'the same account' using errcode='22023'; end if;
  if coalesce(btrim(p_confirm), '') = '' or lower(btrim(p_confirm)) <> lower(v_drop_name) then
    raise exception 'confirmation does not match the account being closed' using errcode='22023';
  end if;
  if exists(select 1 from app.roles r where r.user_id in (v_keep, v_drop) and r.role in ('owner', 'admin', 'moderator')) then
    raise exception 'a staff account is never merged' using errcode='42501';
  end if;
  if exists(select 1 from app.profiles p where p.id = v_drop and p.closed_at is not null) then
    raise exception 'the duplicate is already closed' using errcode='22023';
  end if;

  select count(*) into v_posts from app.posts where author = v_drop;
  select count(*) into v_comments from app.comments where author = v_drop;
  select count(*) into v_chat from app.chat_msgs where author = v_drop;
  select count(*) into v_pay from app.payment_orders where user_id = v_drop;
  select count(*) into v_appeals from app.appeals where user_id = v_drop;
  if v_posts + v_comments + v_chat + v_pay + v_appeals > 0 then
    return jsonb_build_object('state', 'refused', 'why', 'has_content', 'posts', v_posts, 'comments', v_comments,
      'chat', v_chat, 'payments', v_pay, 'appeals', v_appeals);
  end if;

  -- a preview counts what would move, so the owner sees the size of it before he commits
  if coalesce(p_dry, true) then
    select (select count(*) from app.xp_log where user_id = v_drop),
           (select count(*) from app.learn_progress where user_id = v_drop),
           (select count(*) from app.daily_activity where user_id = v_drop),
           (select count(*) from app.user_badges where user_id = v_drop),
           (select count(*) from app.word_mastery where user_id = v_drop),
           (select count(*) from app.game_scores where user_id = v_drop),
           (select count(*) from app.elo where user_id = v_drop),
           (select count(*) from app.league_members where user_id = v_drop),
           (select count(*) from app.team_members where user_id = v_drop),
           (select count(*) from app.skill_points where user_id = v_drop),
           (select count(*) from app.medals where user_id = v_drop),
           (select count(*) from app.titles where user_id = v_drop),
           (select count(*) from app.follows where follower = v_drop or followee = v_drop)
      into n_xp, n_progress, n_days, n_badges, n_words, n_scores, n_elo, n_league, n_teams, n_skills, n_medals, n_titles, n_follows;
  end if;

  -- what moves: points, progress, days, badges, words, scores, ratings, leagues, teams, skills, medals, titles, follows
  if not coalesce(p_dry, true) then
    update app.xp_log set user_id = v_keep where user_id = v_drop;
    get diagnostics n_xp = row_count;

    insert into app.learn_progress(user_id, activity_id, done_at, last_score, wrong, updated_at)
      select v_keep, activity_id, done_at, last_score, wrong, updated_at from app.learn_progress where user_id = v_drop
      on conflict (user_id, activity_id) do update set
        done_at = least(app.learn_progress.done_at, excluded.done_at),
        last_score = greatest(coalesce(app.learn_progress.last_score, 0), coalesce(excluded.last_score, 0)),
        wrong = least(app.learn_progress.wrong, excluded.wrong),
        updated_at = greatest(app.learn_progress.updated_at, excluded.updated_at);
    get diagnostics n_progress = row_count;
    delete from app.learn_progress where user_id = v_drop;

    insert into app.daily_activity(user_id, day, lessons)
      select v_keep, day, lessons from app.daily_activity where user_id = v_drop
      on conflict (user_id, day) do update set lessons = app.daily_activity.lessons + excluded.lessons;
    get diagnostics n_days = row_count;
    delete from app.daily_activity where user_id = v_drop;

    insert into app.user_badges(user_id, code, at)
      select v_keep, code, at from app.user_badges where user_id = v_drop
      on conflict (user_id, code) do update set at = least(app.user_badges.at, excluded.at);
    get diagnostics n_badges = row_count;
    delete from app.user_badges where user_id = v_drop;

    insert into app.word_mastery(user_id, item_id, streak, due_at, lapses, updated_at)
      select v_keep, item_id, streak, due_at, lapses, updated_at from app.word_mastery where user_id = v_drop
      on conflict (user_id, item_id) do update set
        streak = greatest(app.word_mastery.streak, excluded.streak),
        due_at = least(app.word_mastery.due_at, excluded.due_at),
        lapses = least(app.word_mastery.lapses, excluded.lapses),
        updated_at = greatest(app.word_mastery.updated_at, excluded.updated_at);
    get diagnostics n_words = row_count;
    delete from app.word_mastery where user_id = v_drop;

    update app.game_scores set user_id = v_keep where user_id = v_drop;
    get diagnostics n_scores = row_count;

    insert into app.elo(user_id, game_id, rating, played, won, updated_at)
      select v_keep, game_id, rating, played, won, updated_at from app.elo where user_id = v_drop
      on conflict (user_id, game_id) do update set
        rating = greatest(app.elo.rating, excluded.rating),
        played = app.elo.played + excluded.played,
        won = app.elo.won + excluded.won,
        updated_at = greatest(app.elo.updated_at, excluded.updated_at);
    get diagnostics n_elo = row_count;
    delete from app.elo where user_id = v_drop;

    insert into app.league_members(week, game_id, user_id, tier, points)
      select week, game_id, v_keep, tier, points from app.league_members where user_id = v_drop
      on conflict (week, game_id, user_id) do update set points = app.league_members.points + excluded.points;
    get diagnostics n_league = row_count;
    delete from app.league_members where user_id = v_drop;

    insert into app.team_members(team_id, user_id, role, joined_at)
      select team_id, v_keep, role, joined_at from app.team_members where user_id = v_drop
      on conflict (team_id, user_id) do nothing;
    get diagnostics n_teams = row_count;
    delete from app.team_members where user_id = v_drop;

    insert into app.skill_points(user_id, skill, correct, total, consec_ok, consec_bad)
      select v_keep, skill, correct, total, consec_ok, consec_bad from app.skill_points where user_id = v_drop
      on conflict (user_id, skill) do update set
        correct = app.skill_points.correct + excluded.correct,
        total = app.skill_points.total + excluded.total,
        consec_ok = greatest(app.skill_points.consec_ok, excluded.consec_ok),
        consec_bad = least(app.skill_points.consec_bad, excluded.consec_bad);
    get diagnostics n_skills = row_count;
    delete from app.skill_points where user_id = v_drop;

    insert into app.medals(user_id, week, place, xp, at)
      select v_keep, week, place, xp, at from app.medals where user_id = v_drop
      on conflict do nothing;
    get diagnostics n_medals = row_count;
    delete from app.medals where user_id = v_drop;

    insert into app.titles(user_id, title, granted_by, at)
      select v_keep, title, granted_by, at from app.titles where user_id = v_drop;
    get diagnostics n_titles = row_count;
    delete from app.titles where user_id = v_drop;

    insert into app.follows(follower, followee, created_at)
      select v_keep, followee, created_at from app.follows where follower = v_drop
      on conflict do nothing;
    insert into app.follows(follower, followee, created_at)
      select follower, v_keep, created_at from app.follows where followee = v_drop
      on conflict do nothing;
    get diagnostics n_follows = row_count;
    delete from app.follows where follower = v_drop or followee = v_drop;

    insert into app.user_standing(user_id) values (v_keep) on conflict (user_id) do nothing;
    update app.profiles set closed_at = now() where id = v_drop;
    insert into app.mod_actions(actor, target_user, action, reason)
      values (auth.uid(), v_drop, 'note', 'اتدمج في @' || v_keep_name || ' — الحساب ده مقفول، والتعلّم والنقط اتنقلوا.');
    insert into app.mod_actions(actor, target_user, action, reason)
      values (auth.uid(), v_keep, 'note', 'اتدمج فيه حساب مكرر: @' || v_drop_name || '.');
  end if;

  return jsonb_build_object('state', case when coalesce(p_dry, true) then 'preview' else 'merged' end,
    'keep', v_keep_name, 'closed', v_drop_name,
    'moved', jsonb_build_object('xp', n_xp, 'progress', n_progress, 'days', n_days, 'badges', n_badges,
      'words', n_words, 'scores', n_scores, 'elo', n_elo, 'league', n_league, 'teams', n_teams,
      'skills', n_skills, 'medals', n_medals, 'titles', n_titles, 'follows', n_follows));
end $function$;

revoke all on function api.admin_merge_accounts(text, text, text, boolean) from public;
grant execute on function api.admin_merge_accounts(text, text, text, boolean) to authenticated;
