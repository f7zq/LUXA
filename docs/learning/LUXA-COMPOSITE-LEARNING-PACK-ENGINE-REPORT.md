# LUXA — Composite Learning Pack Engine Report

**Date:** 2026-12-07  
**Branch:** `work/luxa-social-experience`  
**Status:** Design and golden reference vectors added; not runtime-executed, not integrated, not imported, not published.

## Work completed

1. Defined the logical-pack / child-activity / segment / manifest model.
2. Specified deterministic contiguous segmentation with a default maximum of 20 children per segment.
3. Preserved original child order and stable canonical activity IDs.
4. Defined manifest checksums, source snapshot pinning, count validation, and exact reconstruction checks.
5. Separated transport segment completion from logical pack completion and learner mastery.
6. Added explicit legacy-consumer compatibility gating and fail-closed reason codes.
7. Added 19 golden reference vectors, including the largest observed 62-child pack, duplicate/missing references, count mismatch, order preservation, checksum acknowledgement, and idempotent retries.

## Design constraints retained

- No truncation, reordering, auto-deduplication, missing-child skipping, or automatic splitting of atomic pedagogical groups.
- No changes to canonical lesson records or learner progress.
- Mastery, spaced-retrieval scheduling, and assessment scoring remain under their existing engine authorities.
- Composite support is not considered ready until the eventual consumer contract acknowledges and validates the manifest checksum.

## Current readiness

| Area | Result |
|---|---|
| Algorithm specification | Defined |
| Policy JSON | Added |
| Golden test vectors | 18 defined; not executed as runtime |
| Existing 90-day source data | Read only |
| Runtime implementation | Not started |
| Frontend/backend/database | Not touched |
| Import/publish | Blocked pending consumer support and human review |

## Next work

Build a deterministic, offline content-package validator that consumes pinned JSON snapshots and emits manifests plus structured findings without changing source files. Before that implementation, validate its schema against all 90 existing packs and classify any atomic-group boundaries that require curriculum review.
