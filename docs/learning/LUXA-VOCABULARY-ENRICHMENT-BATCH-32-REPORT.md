# LUXA — Vocabulary Enrichment Batch 32 (B2)

**Status:** Draft only — not imported and not published.  
**Date:** 2026-12-07  
**Data:** `content/enrichment/vocabulary_enrichment_batch_32_b2.json`  
**Source:** `content/learn_content.json`  
**Range:** `vital` → `wrap` (20 source entries; enrichment IDs 581–600)

## Scope

This batch continues directly after Batch 31 and preserves the next 20 B2 source records in canonical source order. The entry `wind-twist` is specifically the verb pronounced /waɪnd/ (to turn, wrap, or follow a curved path), not the noun `wind` pronounced /wɪnd/.

Each record contains four collocations, two English example sentences with Arabic translations, and one three-option multiple-choice retrieval question with an explanation. IPA and part-of-speech metadata are retained from the canonical source.

## Structural verification

- JSON parses successfully.
- Exactly 20 records with unique enrichment IDs (581–600) and unique source item IDs.
- Source sequence continues immediately after Batch 31 (source order 580–599).
- Every record has exactly four collocations and two bilingual examples.
- Every practice item has three distinct options and a valid correct-answer index.
- All records remain marked `draft_editorial_review_required`.
- Audio and image statuses remain `not_recorded` and `not_created`.
- Canonical `content/learn_content.json` remains unchanged.
- No frontend, backend, application, database, migration, or Supabase files were changed.

## Editorial gate

Human review remains required for American-English naturalness, collocation frequency, Arabic nuance, IPA, and distractor quality before import or student-facing use. Structural verification is not editorial or publication approval. No audio recordings or image assets are included.
