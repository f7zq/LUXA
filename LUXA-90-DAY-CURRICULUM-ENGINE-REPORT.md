# LUXA — 90-day learning engine implementation

Date: 2026-12-05

## Implemented in source

- Added migration `161_ninety_day_curriculum_engine.sql` and test `t083_ninety_day_curriculum.mjs`.
- Added owner-only curriculum administration at `/admin/curriculum`.
- Owner can search learning activities, assign up to 20 activities to each day, inspect all 90 day counts, and publish only after all days have content and sufficient assessment question material.
- Each activity can be assigned to only one day. The map freezes once the plan is published or any learner enrolls, preventing mid-course reshuffling that could corrupt learner progress.
- The student enrollment date is recorded server-side on first visit to the published journey.
- Day access is calculated using `Africa/Cairo`; future activities are denied server-side. A learner who finishes late can complete the overdue day, but the next day does not unlock until the following Cairo calendar day.
- Each day assessment is generated from its mapped learning content, scored server-side, and requires at least 80%. Failed attempts do not unlock the next day.
- Completed previous days can be selected and reviewed. Their completed lessons can be reopened without opening future days.
- The existing generic test submission endpoint is wrapped so a daily assessment cannot be submitted as a placement test to bypass the daily gate.
- The daily gate replaces the old level/unit gate only for a published, owner-curated plan; existing learning behavior remains unchanged while the plan is unpublished.
- No automatic activity batching or guessed curriculum mapping was added.

## Frontend changes

- Added `/admin/curriculum` owner page with activity search, day selector, assignment and publish controls.
- Added `/learn/day-test` assessment route.
- Updated the learning roadmap to show 90-day progress, current day, previous-day review, activity completion, Cairo-midnight lock notice, and the daily assessment action when eligible.
- Existing roadmap remains active until the owner publishes a reviewed plan.

## Static checks

- `npm run check:architecture`: PASS — 75 unique routes.
- `npm run check:translations`: PASS — Arabic/English dictionary parity.
- SQL security scan: PASS — 161 migrations and 660 `SECURITY DEFINER` functions with explicit `search_path`.
- TypeScript/TSX transpilation syntax: PASS — 10 changed TS/TSX files, zero syntax diagnostics.
- `node --check tests/t083_ninety_day_curriculum.mjs`: PASS.

## Not verified

- `t083` was added but not executed because `@electric-sql/pglite` is unavailable in this environment. The full 83-test suite remains unexecuted.
- Migration 161 has not been applied to staging or production.
- Full TypeScript type-check/build and lint remain blocked by missing `@types/node`, `vite/client`, and ESLint dependencies.
- Browser/device E2E and RTL visual acceptance have not been run.

## Required before publishing the learning plan

1. The owner/education reviewer must curate the exact activities for each day. The 90-day plan is deliberately **unpublished** and does not alter the learner roadmap until this is done.
2. Review the sequence, vocabulary load, grammar progression, listening balance, revision days, and assessment quality for all 90 days.
3. Validate the intended B2 outcome with a real CEFR-aligned diagnostic and exit assessment. The system does not guarantee B2 in 90 days for every learner.
4. Run all 83 backend tests and the migration on a clean staging database before enabling the plan for real learners.

## Safety constraints preserved

- No paid provider or subscription was activated.
- No learner progress or content was deleted.
- No live migration or deployment was performed.
