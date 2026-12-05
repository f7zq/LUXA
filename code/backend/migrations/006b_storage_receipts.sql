-- 006b_storage_receipts.sql — STAGING ONLY (never loaded into the PGlite harness: it has no storage schema).
-- Private receipts bucket for the manual payments slice (006_manual_payments.sql).
-- A receipt is private financial data: customers upload only into their own uid folder, only the owner reads.
-- Size/type limits are enforced by the bucket itself (5 MB, jpeg/png/webp only).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types=excluded.allowed_mime_types;

-- one receipt per order: the client uploads to <own uid>/<order id>.<ext>; replacing is allowed while pending.
drop policy if exists receipts_insert on storage.objects;
create policy receipts_insert on storage.objects for insert to authenticated
  with check (bucket_id='receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists receipts_update on storage.objects;
create policy receipts_update on storage.objects for update to authenticated
  using (bucket_id='receipts' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id='receipts' and (storage.foldername(name))[1] = auth.uid()::text);

-- reading is for the owner alone (his panel fetches with his own JWT). Not even the uploader reads it back.
drop policy if exists receipts_owner_read on storage.objects;
create policy receipts_owner_read on storage.objects for select to authenticated
  using (bucket_id='receipts' and app.is_role('owner'));

-- nobody deletes objects directly; the retention sweep inside api.admin_payment_orders owns deletion.
