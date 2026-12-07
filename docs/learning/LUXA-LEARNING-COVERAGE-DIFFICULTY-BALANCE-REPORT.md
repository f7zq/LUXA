# LUXA — Learning Content Coverage & Difficulty Balance Report

**Status:** Implemented as a read-only audit utility; not connected to runtime or database.  
**Branch:** `work/luxa-social-experience`

## Scope
Audits canonical content rows, learning-path targets, proposed daily packs, story references, declared skills, and declared difficulty tags. It deliberately does not infer CEFR or difficulty and does not treat volume balance as a quality score.

## Important source observations
The current canonical content file contains 3,111 rows. The first-pass inventory reports:
- Foundation: 24 foundation rows
- A1: 900 vocabulary, 20 grammar, 7 story rows
- A2: 802 vocabulary, 14 grammar, 5 story rows
- B1: 697 vocabulary, 15 grammar, 5 story rows
- B2: 601 vocabulary, 16 grammar, 5 story rows

The learning path currently has a different distribution from the content file (A1 927, A2 821, B1 717, B2 622, Foundation 24). This is a mapping discrepancy to inspect, not an automatic reassignment instruction.

## Files
- `content/tools/learning-coverage-balance.mjs`
- `content/tools/learning-coverage-balance.test.mjs`
- `content/learning_coverage_balance_policy.json`
- `docs/learning/LUXA-LEARNING-COVERAGE-DIFFICULTY-BALANCE-SPEC.md`

## Safety
No frontend, backend runtime, SQL migration, database, student record, or source content was changed by the engine. CI produces a report artifact; source data remains untouched.
