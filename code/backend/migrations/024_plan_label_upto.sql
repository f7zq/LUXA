-- Wording fix on the 70% under-18 tier. The real discounts are 65.5%, 67.7% and 69.5% against the adult price, so the label says
-- "up to 70%". The 50% tier is exact and is left alone. Prices, codes, durations and segments are untouched. Idempotent.
update app.plans set name_ar = replace(name_ar, '(خصم 70%)', '(خصم لحد 70%)') where name_ar like '%(خصم 70%)%';
