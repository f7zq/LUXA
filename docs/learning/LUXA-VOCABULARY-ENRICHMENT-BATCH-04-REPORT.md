# Vocabulary Enrichment Batch 04 — Verification

**Status:** Draft patch; not merged into canonical learning content.  
**Patch:** `content/vocabulary_enrichment_batch_04_v0.8.1.json`  
**Source:** `content/learn_content.json`

## Scope

Twenty additional vocabulary sense IDs continue the controlled alphabetical sequence after batch 03. Each record includes its exact source ID, word, CEFR level and definition; two bilingual collocations; one additional bilingual example; and one four-option retrieval question.

## Coverage

| Level | Entries |
|---|---:|
| A1 | 4 |
| A2 | 10 |
| B1 | 4 |
| B2 | 2 |
| **Total** | **20** |

## Structural verification

- All 20 item IDs exist in the canonical vocabulary source: PASS.
- Source CEFR labels and definitions match: PASS.
- Each record has exactly two bilingual collocations: PASS.
- Each record has one additional bilingual example: PASS.
- Every retrieval question has four options and exactly one exact answer match: PASS.
- No item ID duplicates batches 01–03: PASS.
- Combined coverage across batches 01–04 is 80 unique vocabulary sense IDs: PASS.
- Canonical `learn_content.json` was not modified: PASS.

## Editorial gate

All records remain draft. Review American-English naturalness, sense-specific collocation fit, Arabic translation quality, and question usefulness before merging. Audio and image assets are not included in this patch. Do not describe this content as published or live.
