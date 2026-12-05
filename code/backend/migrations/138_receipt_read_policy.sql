-- 138: the receipts bucket's owner-read policy (006b) called app.is_role, which a storage policy cannot run (the caller has no
-- execute right on the app schema), so the owner's receipt view failed with "permission denied for function is_role".
-- Found while building the chat image bucket (137), which hit the same wall. The policy now asks a small function in api.
create or replace function api.receipt_owner_may_read() returns boolean language sql stable security definer set search_path='' as $fn$
  select auth.uid() is not null and app.is_role('owner');
$fn$;
revoke all on function api.receipt_owner_may_read() from public, anon;
grant execute on function api.receipt_owner_may_read() to authenticated;
do $outer$ begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists receipts_owner_read on storage.objects;
    create policy receipts_owner_read on storage.objects for select to authenticated
      using (bucket_id='receipts' and api.receipt_owner_may_read());
  end if;
end $outer$;
notify pgrst, 'reload schema';
