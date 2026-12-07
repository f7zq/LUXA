# Vocabulary Enrichment Batch 02 — Verification

**Status:** Draft patch; not merged into canonical learning content.  
**Patch:** content/vocabulary_enrichment_batch_02_v0.8.1.json

## Scope and coverage

Twenty additional exact vocabulary sense IDs were enriched.

| Level | Entries |
|---|---:|
| A1 | 7 |
| A2 | 7 |
| B1 | 3 |
| B2 | 3 |
| **Total** | **20** |

Each entry includes two bilingual collocations, a second bilingual example sentence, and one four-option retrieval question.

## Structural checks

- All 20 IDs exist in the canonical source and their CEFR labels match: PASS.
- All entries have two collocations and a bilingual example: PASS.
- Every MCQ has exactly one option matching its answer: PASS.
- Canonical source remains unchanged: PASS.
- No Oxford CEFR, learning_stage, or learner-progress data was modified.

## Editorial and merge gate

All 20 entries remain draft. Review American usage, Arabic translations, exact sense fit, and question quality before merging. The patch must be applied through a size-safe transformation; do not mark it live until the canonical content and a post-merge validation agree.
