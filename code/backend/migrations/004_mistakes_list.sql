-- 004_mistakes_list.sql — Phase 3, slice 2: the mistake-doctor screen needs the student's own
-- mistake history (slice 1 only exposed the weakest 3). Own rows only, newest first, capped at 200.
-- Server is the only authority: the correct text comes from learn_content, never from the browser.

create or replace function api.mistakes_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  return coalesce((select jsonb_agg(jsonb_build_object(
      'item_id', m.item_id,
      'kind', m.kind,
      'qtype', m.qtype,
      'given', m.given,
      'at', m.created_at,
      'word', c.payload->>'word',
      'ar', c.payload->>'ar') order by m.created_at desc)
    from (select * from app.mistakes where user_id = auth.uid() order by created_at desc limit 200) m
    left join app.learn_content c on c.item_id = m.item_id), '[]'::jsonb);
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant usage on schema api to authenticated;
grant execute on all functions in schema api to authenticated;
