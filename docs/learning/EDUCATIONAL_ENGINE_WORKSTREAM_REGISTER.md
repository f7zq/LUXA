# LUXA — Educational Content & Learning Engine
## Workstream Register and Verified Handoff

**Last verified:** 2026-12-07  
**Purpose:** Keep the educational-content workstreams separate, traceable and resumable across conversations.  
**Safety boundary:** This register does not authorize edits to the React website, backend, database, Supabase, migrations, learner progress or deployment.

## 1. Repository and branch map

| Workstream | Branch | Verified head | Scope |
|---|---|---|---|
| Educational algorithms and architecture | `work/luxa-educational-engine-v08` | `9a827b9032a4f70b1428a69297224d41cc37b751` (baseline before this register) | Algorithm specifications 24–50, catalogue audit and test vectors |
| Vocabulary enrichment drafts | `work/luxa-social-experience` | `1d01717f1fe79e0f66af0b6d0e9eb6276873737d` | Two standalone B2 vocabulary enrichment batches |
| 90-day learning/content plan | `work/luxa-social-experience` (source branch named in the plan) | Must be rechecked before editing | Curriculum, daily packs, stories, review policy and content contracts |
| Website/backend | Separate supplied site/backend workstream | Not part of this register | Do not modify from the educational-content preparation branch |

**Register commit:** `4122d8af0b3875b0493993a39870ca3c830b27ba` (this file).  
**Do not assume these branches are synchronized. Do not merge or cherry-pick between them without a separate review.**

## 2. Verified vocabulary-enrichment status

The following three files were fetched directly from GitHub on `work/luxa-social-experience`:

- `content/enrichment/vocabulary_enrichment_batch_03_b2.json` — 20 entries; blob `bc3fc67360dc4f542d5478d18cd531197e664970`.
- `content/enrichment/vocabulary_enrichment_batch_04_b2.json` — 20 entries; blob `83ac85dabc7de39bd463a1bfc6eb21f93d58445c`.
- `content/enrichment/vocabulary_enrichment_batch_05_b2.json` — 20 entries; blob `1b9f0a6e13f20cb3c09397ebf5fdc3ed77201671`; final QA commit `1ac82f4a195c4960bf1edbdc6a1d1dc79bc82625`.

**Verified total: 60 entries across these three files.** A previously mentioned total of 200 has not been substantiated by the files checked in this audit and must not be reported as verified. Batch 05 covers the next 20 B2 source records in order, from `aside` through `bitter`; it was fetched back from GitHub and validated against the source list.

Both files identify themselves as `draft_not_imported`. Their content is supplemental and has not been imported into the source learning content, dictionary, learning path, database or website. Editorial review is still required. Batch 03 explicitly flags some Arabic example translations for editorial completion; neither batch claims that audio or image assets exist.

Before creating batch 06:
1. Fetch the exact source vocabulary list and current enrichment directory from the intended branch.
2. Confirm the final source item and source-order position in batch 04.
3. Check for duplicate source IDs and repeated senses across all existing batches.
4. Continue only with the next verified source entries; preserve original CEFR and learning-stage metadata.
5. Keep the new batch as a separate draft file and validate its JSON and item count.

## 3. Verified algorithm status

On `work/luxa-educational-engine-v08`:

- The algorithm folder contains specification drafts numbered 24–50.
- The v0.8 changelog provenance is explicit for algorithms 48–50.
- Algorithms 24–47 are drafts whose canonical names, numbering and dependencies still require reconciliation against the original v0.5–v0.7 roadmap.
- Algorithms 01–23 are not present in the current algorithm folder and must be recovered from source, not invented.
- Three JSON test-vector files cover algorithms 48, 49 and 50, with 17 described cases in total. These are test vectors, not executable automated tests.
- No runtime implementation, React integration, API, SQL, migration, Supabase setting or live learner data was changed by this algorithm preparation work.

Key files:
- `docs/learning/algorithms/README.md`
- `docs/learning/algorithms/ALGORITHM_CATALOGUE_AUDIT.md`
- `docs/learning/algorithms/test-vectors/`

## 4. Verified curriculum/content-plan status

The 90-day master plan records a source audit of 3,111 learning-content records, including 3,000 vocabulary senses, 65 grammar activities, 22 existing stories and 24 Foundation activities. It also documents 23 additional story drafts and a proposed 45-story catalogue.

Important constraints already identified:
- 3,000 vocabulary senses are not necessarily 3,000 unique written forms; multiple senses must remain distinct.
- Original Oxford CEFR metadata must remain separate from LUXA learning-stage placement.
- The current day engine limit is 20 activity IDs per day; proposed composite packs need runtime support and must not be truncated.
- 90 days is a study plan, not a guarantee of B2. Progression requires evidence across skills.
- Story drafts, audio, illustrations, phoneme timing and viseme assets require review/production; structural validation alone does not establish publication readiness.

Relevant planning files include:
- `docs/learning/LUXA-EDUCATION-MASTER-PLAN-90D.md`
- `docs/learning/LUXA-CONTENT-DATA-CONTRACT.md`
- `docs/learning/LUXA-COMPOSITE-PACK-REQUIREMENTS.md`
- `docs/learning/INDEX.md` (recheck availability on the selected branch before relying on it)

## 5. Working rules for every continuation

1. Start by checking the branch head and the latest relevant files on GitHub.
2. State the active workstream before making edits.
3. Keep vocabulary, stories/activities, algorithms, and website/backend changes separate.
4. Do not report draft content as reviewed, published, imported, or implemented.
5. Validate every generated JSON file (parse, schema, IDs, counts, references, answer keys and duplicate checks where applicable).
6. Commit only the files for the active workstream and report the exact branch, paths and commit SHA.
7. Do not modify the website, backend, database, migrations, RLS, learner data or deployment under this preparation scope.
8. If a task needs a source document or asset that is absent, recover it from GitHub or report the blocker; do not fabricate it.

## 6. Next safe actions

1. Continue vocabulary enrichment from batch 04 only after verifying the source sequence and all prior batches on `work/luxa-social-experience`.
2. Separately recover the canonical algorithm catalogue 01–47 from the v0.5–v0.7 source history and reconcile drafts 24–47.
3. Separately audit story drafts and question quality against the 90-day curriculum.
4. Prepare executable pure-function algorithm tests only after the canonical contracts are reconciled; do not connect them to the website/backend yet.

**Current continuation default:** vocabulary enrichment is the active content-production task unless the user explicitly names another workstream.
