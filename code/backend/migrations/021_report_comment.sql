-- Phase 7 addition: members can report a comment too. One report per member per item, for posts, comments and chat messages.
-- The reported member is not told. The inbox row keeps a copy of the text.
delete from app.reports a using app.reports b
  where a.target_kind in ('post','comment') and b.target_kind = a.target_kind and a.reporter = b.reporter and a.target_id = b.target_id and a.id > b.id;
create unique index if not exists reports_once_idx on app.reports(reporter, target_kind, target_id) where target_kind in ('post','comment');

create or replace function api.report_post(p_post bigint, p_reason text, p_note text default null) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.posts; au record;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if p_reason not in ('abuse','spam','inappropriate','other') then raise exception 'bad reason' using errcode='22023'; end if;
  perform app.rate_limit('report',5);
  select * into v from app.posts where id=p_post and deleted_at is null;
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if v.author = me then raise exception 'own post' using errcode='22023'; end if;
  select username, display_name into au from app.profiles where id=v.author;
  insert into app.reports(reporter,target_kind,target_id,target_user,reason,note,snapshot)
    values(me,'post',p_post::text,v.author,p_reason,left(p_note,500),
      jsonb_build_object('body',v.body,'sent_at',v.created_at,'sender',au.username,'sender_name',au.display_name))
    on conflict do nothing;
end $$;

create or replace function api.report_comment(p_comment bigint, p_reason text default 'inappropriate', p_note text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); v app.comments; au record; n int;
begin
  if me is null then raise exception 'forbidden' using errcode='42501'; end if;
  if p_reason not in ('abuse','spam','inappropriate','other') then raise exception 'bad reason' using errcode='22023'; end if;
  perform app.rate_limit('report',5);
  select * into v from app.comments where id=p_comment;
  if not found then raise exception 'not found' using errcode='P0002'; end if;
  if v.author = me then raise exception 'own comment' using errcode='22023'; end if;
  select username, display_name into au from app.profiles where id=v.author;
  insert into app.reports(reporter,target_kind,target_id,target_user,reason,note,snapshot)
    values(me,'comment',p_comment::text,v.author,p_reason,left(p_note,500),
      jsonb_build_object('body',v.body,'post',v.post_id,'sent_at',v.created_at,'sender',au.username,'sender_name',au.display_name))
    on conflict do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('ok',true,'already',n=0);
end $$;

revoke all on function api.report_comment(bigint,text,text) from public, anon;
grant execute on function api.report_comment(bigint,text,text) to authenticated;
