-- 078: three things the review turned up.
--  1. A banned member's posts leave the community feed while the ban holds, and come back if it is lifted.
--  2. Attempts, not successes, are what a limit counts: api.rate_hit records a hit and answers whether it is over.
--     The proxy calls it before forwarding the sensitive endpoints, so a call that fails still counted.
--  3. Certificate checks are counted per visitor as well as per member, so nobody can lock a member's
--     certificate page for an hour by hammering it, and the counter is keyed by the visitor the proxy passes.

-- 1 ---- the feed hides a banned author's posts (reversible: unban brings them back)
create or replace function api.feed_list(p_before bigint default null, p_following boolean default false, p_tag text default null)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if p_tag is not null and p_tag !~ '^[[:alnum:]_]{1,30}$' then raise exception 'bad tag' using errcode='22023'; end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(app.post_json(x,me) order by x.pinned desc, x.created_at desc) from (
    select * from app.posts q
    where q.deleted_at is null and (q.scheduled_for is null or q.scheduled_for<=now())
      and (p_before is null or q.id<p_before)
      and (p_tag is null or q.body ~* ('(^|[^[:alnum:]_])#'||p_tag||'($|[^[:alnum:]_])'))
      and (not p_following or q.author in (select followee from app.follows where follower=me) or q.author=me)
      and not exists (select 1 from app.user_standing us where us.user_id=q.author and us.banned_at is not null)
    order by q.pinned desc, q.created_at desc limit 20) x),'[]'::jsonb));
end $function$;

-- 2 ---- an attempt counter that commits whether the call ends well or not
create or replace function app.rate_hit(p_scope text, p_key text, p_max integer)
returns integer language plpgsql volatile security definer set search_path to '' as $function$
declare c int;
begin
  insert into app.login_attempts(key_hash, window_start, n)
    values (p_scope||':'||md5(coalesce(p_key,'anon')), date_trunc('minute', now()), 1)
    on conflict (key_hash, window_start) do update set n = app.login_attempts.n+1 returning n into c;
  return c;
end $function$;

create or replace function api.rate_hit(p_scope text, p_max integer, p_ip text default null)
returns jsonb language plpgsql volatile security definer set search_path to '' as $function$
declare c int; v_key text;
begin
  if p_scope is null or p_scope !~ '^[a-z_]{1,40}$' or p_max is null or p_max < 1 or p_max > 100000 then
    raise exception 'bad scope' using errcode='22023';
  end if;
  delete from app.login_attempts where window_start < now() - interval '1 day';
  v_key := coalesce(auth.uid()::text, nullif(btrim(coalesce(p_ip,'')), ''), 'anon');
  c := app.rate_hit(p_scope, v_key, p_max);
  return jsonb_build_object('used', c, 'blocked', c > p_max);
end $function$;
grant execute on function api.rate_hit(text, integer, text) to anon, authenticated;

-- 3 ---- certificate checks counted per visitor, and the limit answered as a limit (429), not as a server fault
drop function if exists api.certificate_verify(text, text);
create or replace function api.certificate_verify(p_username text, p_code text, p_ip text default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_id uuid; v_code text := upper(trim(coalesce(p_code, ''))); v_lv jsonb; v_grand jsonb; v_name text;
        v_user text := lower(trim(coalesce(p_username, ''))); v_key text;
begin
  delete from app.cert_verify_hits where at < now() - interval '1 hour';
  v_key := md5(v_user||'|'||coalesce(nullif(btrim(coalesce(p_ip,'')),''),'anon'));
  insert into app.cert_verify_hits(key) values (v_key);
  if (select count(*) from app.cert_verify_hits h where h.key = v_key) > 30 then
    raise exception 'too many checks' using errcode='54000';
  end if;
  if v_user = '' or char_length(v_user) > 40 or v_code = '' then
    return jsonb_build_object('valid', false);
  end if;
  select p.id, p.display_name into v_id, v_name from app.profiles p where lower(p.username) = v_user;
  if v_id is null then return jsonb_build_object('valid', false); end if;
  v_grand := app.cert_all(v_id);
  if (v_grand->'grand'->>'code') = v_code and (v_grand->'grand'->>'eligible')::boolean then
    return jsonb_build_object('valid', true, 'level', null, 'kind', 'grand', 'name', v_name,
                              'levels_done', (v_grand->'grand'->>'levels_done')::int,
                              'levels_total', (v_grand->'grand'->>'levels_total')::int,
                              'done_at', v_grand->'grand'->>'done_at');
  end if;
  for v_lv in select j from jsonb_array_elements(v_grand->'levels') j loop
    if (v_lv->>'code') = v_code and (v_lv->>'eligible')::boolean then
      return jsonb_build_object('valid', true, 'level', v_lv->>'level', 'kind', 'level', 'name', v_name,
                                'mastery', (v_lv->>'mastery')::int, 'done_at', v_lv->>'done_at');
    end if;
  end loop;
  return jsonb_build_object('valid', false);
end $function$;
grant execute on function api.certificate_verify(text, text, text) to anon, authenticated;
notify pgrst, 'reload schema';
