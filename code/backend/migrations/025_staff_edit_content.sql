-- Owner and team (owner, admin, moderator) can edit any post or comment, with no time window. Members edit only their own within
-- 15 minutes (posts: the post_edit_minutes setting). The edited mark stays whoever edits. A staff edit of someone else's content
-- is written to the moderation log with the text before and after. Comments get an edit for the first time here.
alter table app.comments add column if not exists edited_at timestamptz;

create or replace function api.post_edit(p_id bigint, p_body text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; staff boolean; nb text := btrim(coalesce(p_body,''));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('post_edit',10);
  staff := app.is_role('owner') or app.is_role('admin') or app.is_role('moderator');
  select * into v from app.posts where id=p_id and deleted_at is null;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  if char_length(nb) not between 1 and 1000 then raise exception 'bad body' using errcode='22023'; end if;
  if v.author = me then
    if not staff and v.created_at < now()-make_interval(mins=>app.setting('post_edit_minutes',15)) then raise exception 'edit window closed' using errcode='42501'; end if;
  elsif not staff then
    raise exception 'forbidden' using errcode='42501';
  else
    insert into app.mod_actions(actor,target_user,action,reason)
      values(me, v.author, 'content_edited', left('post #' || v.id || ' | before: ' || v.body || ' | after: ' || nb, 500));
  end if;
  update app.posts set body=nb, edited_at=now() where id=p_id;
end $$;

create or replace function api.comment_edit(p_id bigint, p_body text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); c app.comments; staff boolean; nb text := btrim(coalesce(p_body,''));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('comment_edit',20);
  staff := app.is_role('owner') or app.is_role('admin') or app.is_role('moderator');
  select * into c from app.comments where id=p_id;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  if char_length(nb) not between 1 and 500 then raise exception 'bad body' using errcode='22023'; end if;
  if c.author = me then
    if not staff and c.created_at < now()-make_interval(mins=>app.setting('post_edit_minutes',15)) then raise exception 'edit window closed' using errcode='42501'; end if;
  elsif not staff then
    raise exception 'forbidden' using errcode='42501';
  else
    insert into app.mod_actions(actor,target_user,action,reason)
      values(me, c.author, 'content_edited', left('comment #' || c.id || ' | before: ' || c.body || ' | after: ' || nb, 500));
  end if;
  update app.comments set body=nb, edited_at=now() where id=p_id;
end $$;

create or replace function api.comments_list(p_post bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'parent',c.parent_id,'body',c.body,'at',c.created_at,'author',app.display_of(c.author),'mine',c.author=me,'edited',c.edited_at is not null) order by c.created_at)
    from (select * from app.comments where post_id=p_post order by created_at limit 200) c),'[]'::jsonb));
end $$;

revoke all on function api.comment_edit(bigint,text) from public, anon;
grant execute on function api.comment_edit(bigint,text) to authenticated;
