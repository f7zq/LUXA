-- 111: the rating's expectation is measured against a fixed 1000 bar, with par as the score that counts as a win.
-- (108 compared the rating to par on the same axis, so a 1000 rating could only ever lose points.)
create or replace function app.elo_apply(p_user uuid, p_game text, p_score int) returns int language plpgsql security definer set search_path='' as $$
declare v_par int := app.setting('elo_par',60); v_k int := app.setting('elo_k',24);
        v_rating int; v_expected numeric; v_result int; v_delta int; v_new int;
begin
  if p_user is null or p_score is null then return null; end if;
  select rating into v_rating from app.elo where user_id = p_user and game_id = p_game;
  v_rating := coalesce(v_rating, 1000);
  v_expected := 1.0 / (1.0 + power(10, (1000 - v_rating) / 400.0));
  v_result := case when p_score >= v_par then 1 else 0 end;
  v_delta := round(v_k * (v_result - v_expected));
  v_new := least(3000, greatest(100, v_rating + v_delta));
  insert into app.elo(user_id, game_id, rating, played, won, updated_at)
    values (p_user, p_game, v_new, 1, v_result, now())
    on conflict (user_id, game_id) do update set rating = excluded.rating, played = app.elo.played + 1,
      won = app.elo.won + v_result, updated_at = now();
  return v_new;
end $$;
revoke execute on function app.elo_apply(uuid,text,int) from public, anon, authenticated;
-- the ratings so far were made under the broken rule, so the staging fixtures start level again
update app.elo set rating = 1000, played = 0, won = 0;
notify pgrst, 'reload schema';
