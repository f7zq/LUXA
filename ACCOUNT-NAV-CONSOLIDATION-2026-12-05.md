# LUXA – Account navigation consolidation

## Changes
- Unified the Arabic navigation label `حسابي` as `الحساب`.
- Renamed the account screen heading from `حسابي` to `الحساب`.
- Changed the signed-in header avatar destination to `/account`, so it opens the same account-management area instead of sending the user to a separate public-profile route.
- Renamed the Arabic site-map group from `حسابي وجوائزي` to `الحساب والجوائز`.
- Kept public member profiles available through community/member links; no profile route or account data was deleted.

## Checks
- `node frontend/scripts/check-architecture.mjs` — PASS
- `node frontend/scripts/check-translations.mjs` — PASS
- `node frontend/scripts/check-ui-contracts.mjs` — PASS
- Full TypeScript/Vite build and browser visual QA were not run because frontend dependencies are not installed in this environment.
