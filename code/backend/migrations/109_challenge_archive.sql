-- 109: phase 11 — the challenge archive: every challenge my team has been in that is over, with its result.
create or replace function api.challenges_archive(p_limit int default 20) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare me uuid := auth.uid(); v_mine bigint; v_lim int := greatest(least(coalesce(p_limit,20),50),1);
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('challenges_archive', 90);
  v_mine := app.team_of(me);
  if v_mine is null then return jsonb_build_object('team', null, 'tally', '{}'::jsonb, 'items', '[]'::jsonb); end if;
  perform api.challenge_finish(c.id) from app.team_challenges c
    where c.status = 'running' and c.ends_at <= now() and (c.team_a = v_mine or c.team_b = v_mine);
  return jsonb_build_object(
    'team', app.team_json(v_mine, me),
    'tally', (select jsonb_build_object(
        'won', count(*) filter (where c.status = 'finished' and c.winner = v_mine),
        'lost', count(*) filter (where c.status = 'finished' and c.winner is not null and c.winner <> v_mine),
        'draw', count(*) filter (where c.status = 'finished' and c.winner is null),
        'unplayed', count(*) filter (where c.status in ('declined','canceled')))
      from app.team_challenges c where c.team_a = v_mine or c.team_b = v_mine),
    'items', (select coalesce(jsonb_agg(app.challenge_json(c, me) || jsonb_build_object('result',
        case when c.status = 'finished' then
               case when c.winner = v_mine then 'won' when c.winner is null then 'draw' else 'lost' end
             else c.status end) order by coalesce(c.ends_at, c.created_at) desc, c.id desc), '[]'::jsonb)
      from (select * from app.team_challenges c
             where c.status in ('finished','declined','canceled') and (c.team_a = v_mine or c.team_b = v_mine)
             order by coalesce(c.ends_at, c.created_at) desc, c.id desc limit v_lim) c));
end $fn$;

revoke execute on function api.challenges_archive(int) from public, anon;
grant execute on function api.challenges_archive(int) to authenticated;
notify pgrst, 'reload schema';
