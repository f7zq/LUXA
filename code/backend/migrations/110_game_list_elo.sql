-- 110: phase 11 — the arcade's catalogue carries the member's rating for each game.
drop function if exists api.game_list();
create or replace function api.game_list()
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_lv int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  v_lv := app.level_of(app.xp_total(me));
  return jsonb_build_object('level',v_lv,'items',coalesce((
    select jsonb_agg(jsonb_build_object('id',g.id,'title',g.title,'title_en',g.title_en,'category',g.category,
      'free',g.free,'min_level',g.min_level,'locked',v_lv < g.min_level,
      'best',(select max(s.score) from app.game_scores s where s.game_id=g.id and s.user_id=me),
      'elo',(select e.rating from app.elo e where e.game_id=g.id and e.user_id=me),
      'plays',(select count(*) from app.game_scores s where s.game_id=g.id and s.user_id=me)) order by g.ord)
    from app.games g),'[]'::jsonb));
end $fn$;
revoke execute on function api.game_list() from public, anon;
grant execute on function api.game_list() to authenticated;
notify pgrst, 'reload schema';
