-- 145: phase 7 «ناس مباشر» — the members online right now, with a challenge or a follow. The panel already counted
-- online members (133); this is the members-facing page. The server owns the whole row: who is shown, whether I
-- follow them, whether we follow each other (a duel needs that, 129), and whether a duel between us is already open.
-- Kids-mode accounts never appear on the list and cannot open it, the same rule the teams list already follows.

create or replace function api.online_now() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare me uuid := auth.uid(); v_kid boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('online_now', 60);
  select kids_mode into v_kid from app.profiles where id = me;
  if coalesce(v_kid, false) then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('count', (select count(*) from app.presence pe join app.profiles pr on pr.id = pe.user_id
      where pe.at > now() - interval '5 minutes' and pe.user_id <> me
        and coalesce(pr.completed, false) and not coalesce(pr.kids_mode, false)),
    'items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'person', app.display_of(pr.id),
      'level', app.my_level(pr.id),
      'status_line', pr.status_line,
      'following', exists(select 1 from app.follows f where f.follower = me and f.followee = pr.id),
      'mutual', app.are_mutual(me, pr.id),
      'duel_open', exists(select 1 from app.duels d where d.status in ('waiting','running')
                          and ((d.from_user = me and d.to_user = pr.id) or (d.from_user = pr.id and d.to_user = me)))
    ) order by pe.at desc)
    from app.presence pe join app.profiles pr on pr.id = pe.user_id
    where pe.at > now() - interval '5 minutes' and pe.user_id <> me
      and coalesce(pr.completed, false) and not coalesce(pr.kids_mode, false)
    limit 50), '[]'::jsonb));
end $$;

revoke all on function api.online_now() from public, anon;
grant execute on function api.online_now() to authenticated;
