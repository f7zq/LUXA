-- Owner and team (owner, admin, moderator) can edit any chat message at any time. Everyone else edits only their own message
-- inside 15 minutes. An edited message keeps its edited mark whoever edited it. A staff edit of someone else's message is written
-- to the moderation log with the editor, the author, and the text before and after.
alter table app.mod_actions drop constraint if exists mod_actions_action_check;
alter table app.mod_actions add constraint mod_actions_action_check check (action in ('warn','suspend','ban','unban','dismiss','note','content_deleted','content_edited'));

create or replace function api.chat_edit(p_id bigint, p_body text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.chat_msgs; staff boolean; nb text := btrim(coalesce(p_body,''));
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  perform app.rate_limit('chat_edit',20);
  if char_length(nb) not between 1 and 500 then raise exception 'bad body' using errcode='22023'; end if;
  staff := app.is_role('owner') or app.is_role('admin') or app.is_role('moderator');
  select * into v from app.chat_msgs where id=p_id;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  if v.author is not distinct from me then
    if not staff and v.created_at <= now()-interval '15 minutes' then raise exception 'forbidden' using errcode='42501'; end if;
  elsif not staff then
    raise exception 'forbidden' using errcode='42501';
  else
    insert into app.mod_actions(actor,target_user,action,reason)
      values(me, v.author, 'content_edited', left('chat ' || v.room || ' #' || v.id || ' | before: ' || v.body || ' | after: ' || nb, 500));
  end if;
  update app.chat_msgs set body=nb, edited_at=now() where id=p_id;
end $$;
