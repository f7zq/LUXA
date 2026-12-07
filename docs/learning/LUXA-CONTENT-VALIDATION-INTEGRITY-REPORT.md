# LUXA — Content Validation & Integrity Engine Report

**Date:** 2026-12-07  
**Branch:** `work/luxa-social-experience`  
**Status:** Read-only structural audit; findings are not approval.

## Actual source coverage
- Canonical learning content: 3111 rows, 3111 unique IDs.
- Learning path: 3111 rows, 3111 unique activity IDs.
- Stage map: 3000 entries.
- Daily learning packs: 90.
- Separate additional story drafts: 23.
- Story catalogue: 45.

## Findings
- Total findings: **151** (all are blocking under the current proposed gate).
- Severity distribution: {"medium":147,"critical":2,"high":2}.
- Rule distribution: {"DAILY_PACK_DIRECT_LIMIT":56,"MCQ_ANSWER_KEY_INVALID":2,"MCQ_DUPLICATE_OPTIONS":2,"STORY_NOT_APPROVED":45,"STORY_EDITORIAL_REVIEW_REQUIRED":23,"STORY_HUMAN_REVIEW_PENDING":23}.

## Important interpretation
- Daily pack count uses only `foundation_item_ids`, `vocabulary_item_ids`, `grammar_item_ids`, and `story_item_ids`; 56 days exceed the documented 20-direct-item consumer limit. This remains a compatibility blocker, not a reason to truncate content.
- Story references are checked against both canonical content and the separate 23-story draft file; catalogue links resolve in this combined inventory.
- Draft publication and editorial review flags remain blockers, not content defects. They require explicit review/approval.

## Not performed
No human English/Arabic/CEFR review, actual asset-file verification/playback/licensing check, runtime tests, React build, backend tests, database checks, or deployment tests.

## Preservation
No canonical content, app code, database, migration, or deployment file was changed. This report records findings only.
