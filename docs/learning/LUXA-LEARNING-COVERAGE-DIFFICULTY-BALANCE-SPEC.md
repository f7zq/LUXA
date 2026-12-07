# LUXA — Learning Content Coverage & Difficulty Balance Engine

## Purpose
A deterministic, read-only inventory of learning-stage coverage, content-type distribution, learning-path mapping, daily-pack references, and explicitly declared skill/difficulty metadata.

## Inputs
- `content/learn_content.json`: canonical learning rows.
- `content/learn_path.json`: canonical path targets.
- `content/learning_90_day_packs.json`: proposed 90-day daily packs.
- `content/stories_additional_23.json`: story catalog under `content_rows`.

## Outputs
- Per-level row totals and per-type counts for Foundation/A1/A2/B1/B2.
- Path target and daily-pack phase distribution.
- Vocabulary pack assignment coverage, duplicates, and unresolved IDs.
- Explicit skill and difficulty coverage; missing tags are counted, never guessed.
- Findings with stable codes/severity and source SHA-256 values.

## Guardrails
The engine does not score educational quality from raw volume, infer CEFR or difficulty, mutate source files, validate learner state, or import data. B2 project metadata remains distinct from canonical learning rows. Any semantic CEFR/difficulty judgment requires human review.

## Run
```sh
node --test content/tools/learning-coverage-balance.test.mjs
node content/tools/learning-coverage-balance.mjs --source-commit <sha> --out /tmp/luxa-coverage-report.json
```

The CLI refuses to overwrite any input file. Report output should be stored outside the repository or in CI artifacts.
