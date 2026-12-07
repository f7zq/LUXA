# LUXA — Content Validation & Integrity Engine Report

**Date:** 2026-12-07  
**Branch:** `work/luxa-social-experience`  
**Status:** Read-only structural audit; findings are not approval.

## Actual audit scope
- `learn_content.json`: 3111 rows; 3111 unique IDs.
- `learn_path.json`: 3111 rows; 3111 unique activity IDs.
- `lexicon_learning_stage_map.json`: 3000 entries.
- `learning_90_day_packs.json`: 90 daily packs.
- `stories_additional_23.json`: 23 additional story rows.
- `library_story_catalogue_45_draft.json`: 45 catalogue entries.

## Findings
- Total deterministic findings: **174**.
- Blocking findings under the proposed policy: **174**.
- By severity: {"critical":2,"high":48,"medium":124}.
- By rule: {"MCQ_ANSWER_KEY_INVALID":2,"MCQ_DUPLICATE_OPTIONS":2,"DAILY_PACK_UNKNOWN_CONTENT_ID":23,"DAILY_PACK_DIRECT_LIMIT":56,"STORY_LINK_TARGET_MISSING":23,"STORY_NOT_APPROVED":45,"STORY_EDITORIAL_REVIEW_REQUIRED":23}.

## Interpretation
These are structural findings only. In particular, missing or mismatched fields are not silently repaired. The story catalogue's draft/review flags remain blockers. The known daily-pack consumer limit remains a blocker until a composite-aware consumer exists; this audit does not alter the packs.

## Not performed
- Human linguistic/CEFR/translation review.
- Actual asset-file existence, playback, image suitability, or licensing verification.
- Runtime unit/integration tests, React build, backend tests, database checks, or deployment tests.

## Source preservation
No canonical content JSON, app code, database file, migration, or deployment configuration was modified. Findings are saved as a separate audit artifact for review.
