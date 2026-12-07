# Vocabulary Enrichment Batch 25 — Verification

**Status:** Draft patch; not merged into canonical learning content.  
**Patch:** `content/vocabulary_enrichment_batch_25_v0.8.1.json`  
**Source:** `content/learn_content.json`

## Scope

Twenty next-uncovered vocabulary sense IDs after `climb` in canonical alphabetical ID order. The two distinct senses of `close` are preserved as separate IDs (`close-near` and `close-shut`). Each record contains two bilingual collocations, one additional bilingual example, and one four-option retrieval question.

## Included IDs

- `clock` — clock (A1)
- `close-near` — close (A2)
- `close-shut` — close (A1)
- `closed` — closed (A2)
- `closely` — closely (B2)
- `closet` — closet (A2)
- `cloth` — cloth (B1)
- `clothes` — clothes (A1)
- `clothing` — clothing (A2)
- `cloud` — cloud (A2)
- `club` — club (A1)
- `clue` — clue (B1)
- `coach` — coach (A2)
- `coal` — coal (B1)
- `coast` — coast (A2)
- `coat` — coat (A1)
- `code` — code (A2)
- `coffee` — coffee (A1)
- `coin` — coin (B1)
- `cold` — cold (A1)

## Level distribution

| Level | Entries |
|---|---:|
| A1 | 7 |
| A2 | 8 |
| B1 | 4 |
| B2 | 1 |
| **Total** | **20** |

## Structural verification

- 20 unique records: PASS.
- Two bilingual collocations and one bilingual example per record: PASS.
- Four distinct options and exactly one answer match per question: PASS.
- Source headwords, CEFR labels, and definitions retained: PASS.
- IDs follow the next uncovered canonical source sequence after `climb`: PASS.
- No overlap with batches 01–24: PASS (checked against the canonical source and existing patches).
- Canonical `learn_content.json` unchanged: PASS.

## Editorial gate

Draft only. Human editorial review is still required for natural American English, sense-specific usage, Arabic translations, and pedagogical quality. Structural verification is not publication approval.
