# LUXA — Learning Content Quality & Pedagogical Signal Auditor

**Status:** Executable, read-only heuristic audit; not editorial approval  
**Version:** 1.0.0

## Purpose

Turn the existing content-integrity policy into an executable quality-signal pass over canonical vocabulary rows and the 23 additional story drafts. This pass detects objective structural/pedagogical risk signals while keeping human linguistic judgment separate.

## Checks

### Vocabulary
- Required English definition, IPA, Arabic explanation and Arabic pronunciation support.
- At least one example, with English and Arabic text on each example.
- Exact English example reuse across different vocabulary IDs (low-severity review signal).
- Very long example sentences (over 30 whitespace-delimited tokens; low-severity review signal).
- Literal target-form absence is informational only; inflection, synonymy, and contextual examples can be valid.
- Empty vocabulary question arrays are intentionally not flagged because the audited export uses a separate question-generation path.

### Stories
- Bilingual title and sentence pairs.
- At least four sentence pairs as a low-severity review cue.
- Comprehension questions with prompt, answer and at least two options.
- Options unique after Unicode NFC and whitespace normalization.
- Correct answer matches exactly one option; otherwise critical.
- Missing explanation is low severity.
- Non-approved editorial review status is medium; it is not a judgment that the story text is bad.

### Cross-content
- Duplicate canonical IDs are critical.

## Output and determinism

The report includes source blob SHA-256 hashes, pinned commit, validator version, stable finding IDs, severity, blocking flags, source path, entity ID, field path, and concise evidence. Findings sort deterministically by severity/rule/entity/field. The command is read-only and never changes, fixes, deletes, approves, quarantines, or publishes source records.

## Run

```bash
node --test content/tools/learning-content-quality-audit.test.mjs
node content/tools/learning-content-quality-audit.mjs --source-commit <commit> --out /tmp/luxa-content-quality.json
```

The audit exits non-zero when critical or high findings exist. Medium findings remain visible for editorial review. CI uploads the full report as an artifact.

## Limits

Automated checks cannot decide naturalness, grammar correctness, CEFR suitability, Arabic translation fidelity, factual/cultural accuracy, distractor plausibility, story coherence, pronunciation quality, accessibility, or instructional effectiveness. Those require qualified review and learner piloting.
