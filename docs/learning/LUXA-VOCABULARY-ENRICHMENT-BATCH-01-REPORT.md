# Vocabulary Enrichment Batch 01 — Verification

**Status:** Draft patch; not merged into canonical learning content.  
**Patch:** content/vocabulary_enrichment_batch_01_v0.8.1.json  
**Source:** content/learn_content.json

## Scope

Twenty exact existing vocabulary sense IDs were enriched. Each patch record contains:
- exact item_id and source word/level/definition for reconciliation;
- two English collocations with Arabic meanings;
- one additional bilingual example sentence;
- one contextual retrieval question with four options and one correct answer;
- an explicit draft review status.

## Coverage

| Level | Entries |
|---|---:|
| A1 | 2 |
| A2 | 5 |
| B1 | 5 |
| B2 | 8 |
| **Total** | **20** |

## Structural checks

- All 20 item IDs exist in the source file: PASS.
- All source CEFR levels match the patch: PASS.
- All 20 questions have four options: PASS.
- Exactly one option matches the answer for every question: PASS.
- Every entry has two collocations and a bilingual additional example: PASS.
- Source vocabulary records were not modified: PASS.

## Review still required

- Verify each collocation against learner-friendly American English usage.
- Verify Arabic meanings and sentence translations.
- Check that each new question measures the intended sense and does not duplicate existing questions.
- Review multi-sense entries in their exact item_id context.
- Confirm that the patch merge preserves the current content schema and does not change Oxford CEFR or learning_stage.

## Merge boundary

This is a patch file only. It has not been merged into the 3.78 MB canonical content JSON. Do not describe the 20 entries as live or published. A size-safe transformation and post-merge diff/validation are required before updating the canonical source.
