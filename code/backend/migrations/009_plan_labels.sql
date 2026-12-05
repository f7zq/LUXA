-- 009_plan_labels.sql — wording fix on the under-18 plan names.
-- The seed in 006 said "(فتح 50%)", which reads as "unlocks 50%", not as a discount. The tiers are discounts on
-- the adult price (55 → 28 is 50% off; 96 → 48; 466 → 233; and 19/31/142 are the ~70% tier the owner set).
-- Only the word changes; no price, code, duration or segment is touched. Idempotent.
update app.plans set name_ar = replace(name_ar, '(فتح 50%)', '(خصم 50%)') where name_ar like '%(فتح 50%)%';
update app.plans set name_ar = replace(name_ar, '(فتح 70%)', '(خصم 70%)') where name_ar like '%(فتح 70%)%';
