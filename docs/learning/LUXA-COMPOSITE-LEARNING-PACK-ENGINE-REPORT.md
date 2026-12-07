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
8. Added an offline Node.js manifest builder and 12 unit-test cases. The tool reads the 90-day packs, canonical learning content, and 23 additional story records; it writes only to an explicitly requested output path and refuses to overwrite source inputs.
9. Preserved vocabulary checkpoint boundaries and embedded B2 project metadata in the generated manifest.

## Design constraints retained

- No truncation, reordering, auto-deduplication, missing-child skipping, or automatic splitting of atomic pedagogical groups.
- No changes to canonical lesson records or learner progress.
- Mastery, spaced-retrieval scheduling, and assessment scoring remain under their existing engine authorities.
- Composite support is not considered ready until the eventual consumer contract acknowledges and validates the manifest checksum.

## CI execution

The active Phase 0 GitHub Actions workflow now runs the 12 Node.js unit tests, builds a manifest from the exact triggering commit, fails on structural findings, and uploads the derived manifest as a short-lived artifact. An initial run passed 11/12 tests; the optional-checkpoint bug was corrected and the complete rerun is in progress.

## Current readiness

| Area | Result |
|---|---|
| Algorithm specification | Defined |
| Policy JSON | Added |
| Golden test vectors | 19 defined; not executed as runtime |
| Existing 90-day source data | Read only |
| Offline validator | Implemented; CI execution pending |
| Frontend/backend/database | Not touched |
| Import/publish | Blocked pending consumer support and human review |

## Next work

Run the GitHub Actions validation workflow on the pinned branch snapshot, review all emitted findings and the generated manifest artifact, then design consumer-side checksum acknowledgement. Do not treat a generated manifest as import or publication approval.
