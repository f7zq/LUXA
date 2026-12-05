-- Owner and team can delete any chat message, post or comment. A removal of someone else's content by staff is written to the
-- moderation record with a copy of what was removed. Editing is unchanged: only the author, only inside the window.
create or replace function api.chat_delete(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.chat_msgs; staff boolean;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat_del',30);
  staff := app.is_role('owner') or app.is_role('admin') or app.is_role('moderator');
  select * into v from app.chat_msgs where id=p_id;
  if not found then return; end if;
  if v.author is distinct from me and not staff then return; end if;
  if v.author is distinct from me then
    insert into app.mod_actions(actor,target_user,action,reason) values(me, v.author, 'content_deleted', left('chat ' || v.room || ': ' || v.body, 500));
  end if;
  delete from app.chat_msgs where id=p_id;
end $$;

create or replace function api.post_delete(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_del',10);
  select * into v from app.posts where id=p_id;
  if not found then return; end if;
  if v.author<>me and not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  if v.author<>me then
    insert into app.mod_actions(actor,target_user,action,reason) values(me, v.author, 'content_deleted', left('post: ' || v.body, 500));
  end if;
  delete from app.posts where id=p_id;
end $$;

create or replace function api.comment_delete(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); c app.comments;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('comment_del',20);
  select * into c from app.comments where id=p_id;
  if not found then return; end if;
  if c.author<>me and not (app.is_role('owner') or app.is_role('admin') or app.is_role('moderator')) then raise exception 'forbidden' using errcode='42501'; end if;
  if c.author<>me then
    insert into app.mod_actions(actor,target_user,action,reason) values(me, c.author, 'content_deleted', left('comment: ' || c.body, 500));
  end if;
  delete from app.comments where id=p_id;
end $$;
