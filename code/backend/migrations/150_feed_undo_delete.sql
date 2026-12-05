-- 150: undo a post delete (phase 5, feed). A member who deletes his own post by mistake gets a few minutes to bring it
-- back. The post is still really deleted from the feed, and a copy waits in app.post_undos only for that window, so
-- nothing deleted stays readable and the copy is dropped when the window ends or the undo is used.
create table if not exists app.post_undos(
  id bigserial primary key,
  post_id bigint not null,
  author uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  deleted_at timestamptz not null default now(),
  undo_until timestamptz not null
);
alter table app.post_undos enable row level security;
create index if not exists post_undos_window_idx on app.post_undos(post_id, author, undo_until);

-- Deleting a post is unchanged for staff removing someone else's content (no undo, it goes to the moderation record);
-- a member deleting his own keeps a copy for five minutes.
create or replace function api.post_delete(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; v_comments jsonb;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_del',10);
  select * into v from app.posts where id=p_id;
  if not found then return; end if;
  if v.author<>me and not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  if v.author=me then
    select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb) into v_comments from app.comments c where c.post_id=p_id;
    insert into app.post_undos(post_id, author, payload, undo_until)
      values(p_id, me, jsonb_build_object('post', to_jsonb(v), 'comments', v_comments), now()+interval '5 minutes');
  else
    insert into app.mod_actions(actor,target_user,action,reason) values(me, v.author, 'content_deleted', left('post: ' || v.body, 500));
  end if;
  delete from app.posts where id=p_id;
end $$;

-- Brings the post back with the same id and its comments, inside the window, once, and only for its author.
create or replace function api.post_undo(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path='' as $fn$
declare me uuid := auth.uid(); u app.post_undos;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_undo',10);
  select * into u from app.post_undos where post_id=p_id and author=me and undo_until>now() order by id desc limit 1;
  if not found then raise exception 'undo window over' using errcode='22023'; end if;
  if exists (select 1 from app.posts where id=p_id) then raise exception 'already there' using errcode='22023'; end if;
  insert into app.posts select * from jsonb_populate_record(null::app.posts, u.payload->'post');
  insert into app.comments select * from jsonb_populate_recordset(null::app.comments, u.payload->'comments');
  perform setval('app.posts_id_seq', (select max(id) from app.posts));
  perform setval('app.comments_id_seq', greatest((select coalesce(max(id),1) from app.comments), 1));
  delete from app.post_undos where post_id=p_id and author=me;
  return jsonb_build_object('id', p_id);
end $fn$;

-- Expired copies are dropped on the next delete or undo, and the nightly purge takes the rest.
create or replace function app.post_undos_sweep() returns void language sql security definer set search_path='' as $$
  delete from app.post_undos where undo_until < now() - interval '1 day';
$$;

revoke all on function api.post_undo(bigint) from public, anon;
grant execute on function api.post_undo(bigint) to authenticated;
revoke execute on function app.post_undos_sweep() from public, anon, authenticated;
notify pgrst, 'reload schema';
