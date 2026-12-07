# LUXA — Content Validation & Integrity Engine

**Status:** Specification and reference audit only; no runtime integration or content approval.

## Purpose
Provide deterministic, repeatable validation for canonical learning content, learning-path references, stage maps, daily packs, story catalogues, assessment keys, and asset readiness. Findings are evidence for human review, not automatic editorial decisions.

## Non-negotiable boundaries
- Read-only against canonical source data. Never rewrite, normalize, delete, merge, or auto-correct source records.
- A finding never changes publication status or learner progress.
- Draft/proposed content remains non-publishable until required human review and explicit approval.
- Do not infer semantic correctness from JSON shape. Language quality, CEFR suitability, translation fidelity, and pronunciation accuracy require qualified human review.
- Asset manifest entries marked planned/not-recorded/not-created are not proof that an asset exists.

## Validation pipeline
1. Pin repository branch/commit and exact source blob hashes.
2. Parse each source as UTF-8 JSON; report parse failures separately from content findings.
3. Validate schemas and required fields by content type.
4. Validate stable IDs, uniqueness, cross-file references, level agreement, prerequisite existence, and graph cycles/order.
5. Validate assessment prompts, answer-key membership, option uniqueness, rubric/media references, and question counts.
6. Validate story bilingual fields, linked activity, declared question count, review flags, and publication state.
7. Validate daily-pack IDs, per-day direct-item limits, sequence constraints, and declared totals.
8. Validate asset references against an explicit inventory of delivered files; planned assets remain unverified.
9. Emit stable findings with rule version, evidence, severity, blocking status, source path, entity and field path.
10. Human triage, quarantine where necessary, correction in a new source revision, then rerun.

## Severity and gates
- **Critical:** broken identity, duplicate canonical IDs, invalid answer key, or data corruption risk. Blocks import and publication.
- **High:** missing required field/reference, prerequisite, or level mismatch. Blocks import and publication.
- **Medium:** draft/review pending, missing media required by the activity, or known consumer constraint. Blocks publication/import unless a narrowly scoped, approved, unexpired waiver explicitly permits the limited use.
- **Low:** non-blocking metadata/editorial warning; does not silently become approval.
- **Info:** limitation or context, not a defect.

## Determinism and finding identity
Use a stable finding key from rule ID, source path, entity ID, field path, and normalized evidence hash. Sort by severity then rule and entity ID. Identical source blobs and rule versions must produce identical findings independent of run order. Include source commit, blob SHA, validator version, and run timestamp in each report. For answer-option integrity, normalize Unicode to NFC and collapse surrounding/repeated whitespace while preserving case; capitalization is semantically significant in some Foundation exercises. Exact duplicate options are checked after this normalization, not after case-folding.

## Quarantine and review
States: detected → triaged → quarantined / in_review → corrected_in_source → revalidated → closed. Quarantine is a validation-layer label only; it preserves the source payload and does not mutate the canonical file. A corrected record must arrive as a new reviewed source version. No auto-fix, auto-delete, or auto-publish.

## False positives and waivers
A false positive requires reviewer, evidence, reason, exact rule/entity/source-version scope, and audit timestamp. Suppressions are versioned and expire. Global or wildcard suppression is forbidden. Critical identity and answer-key defects cannot be waived. Expired waivers reopen findings.

## Human-review-only checks
Natural English, CEFR appropriateness, Arabic translation, factual/cultural accuracy, distractor quality, story coherence, pronunciation/IPA, audio quality, licensing, image suitability, and accessibility cannot be approved by structural checks alone.

## Current source coverage
The accompanying audit report documents only deterministic structural checks run against the listed JSON files. It is not a complete language, asset, security, runtime, or production validation.
