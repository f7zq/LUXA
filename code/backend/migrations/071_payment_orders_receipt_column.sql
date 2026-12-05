-- The staging database's app.payment_orders was created before receipt_viewed_at existed in 006, so
-- api.admin_payment_orders raised "column does not exist" and the owner's payment queue answered 400. The column is
-- the retention clock (first owner view starts the 3-day count), so it belongs in the table either way. Idempotent:
-- a database that already has it is untouched.
alter table app.payment_orders add column if not exists receipt_viewed_at timestamptz;
