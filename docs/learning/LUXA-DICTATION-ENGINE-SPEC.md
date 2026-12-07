# LUXA — Dictation & Listening-to-Writing Engine

**Status:** Executable reference implementation; runtime integration pending  
**Policy:** content/dictation_engine_policy.json  
**Implementation:** content/tools/dictation-engine.mjs

## Learning experience

Dictation is a dedicated activity across Foundation, A1, A2, B1, and B2:

- **Foundation:** hear letter sounds, identify and sequence letters, and spell basic words.
- **A1:** hear high-frequency words and short everyday sentences.
- **A2:** transcribe short exchanges and connected sentence groups.
- **B1:** transcribe longer passages and natural connected speech.
- **B2:** work with extended passages, reduced forms, and a more natural pace.

The learner hears an approved audio prompt while its transcript stays hidden. After submitting, the learner receives word-level comparison, missing/extra/substituted words, possible spelling hints, and separate capitalization and punctuation scores. Replay controls belong to the eventual product experience, not this pure evaluator.

## Reference API

### evaluateDictationAttempt({target_text, transcript, task_type, policy_version, case_sensitive})

Returns deterministic lexical, capitalization, punctuation, and weighted overall scores, token alignment, feedback cues, and authority boundaries.

- Word tasks score lexical accuracy only.
- Sentence and paragraph tasks use 80% lexical, 10% capitalization, and 10% punctuation weights.
- Unicode NFC, apostrophe variants, dash variants, and whitespace are normalized.
- Case-insensitive lexical matching is the default; capitalization remains separate.
- Small character-distance substitutions are labeled possible spelling errors, never definitive corrections.
- Missing and extra words are reported separately.
- Empty input, unsupported task types, and oversized text are rejected.

### validateDictationTask(task)

Checks task ID, level, approved status, prompt asset ID, supported task type, target transcript, and the requirement to keep the transcript hidden until submission.

## Integration contract

The caller must authenticate the learner, select an approved task and playable audio asset, keep the target transcript inaccessible before submission, handle playback/replay/failure, accept the learner transcript, and call the evaluator only after submission. Playback or asset failures must be unscorable, not learner mistakes. Dictation evidence must be considered separately from mastery and progression.

The engine does not record audio, perform speech recognition, store learner data, call APIs, unlock lessons, award mastery, or publish content.

## Verification

Run: node --test content/tools/dictation-engine.test.mjs

Tests cover exact matches, spelling hints, omissions, additions, word order, punctuation, capitalization, apostrophe and Unicode normalization, task validation, bounds, deterministic output, and authority boundaries.

## Limitations

Character-edit distance is only a spelling-review hint; it cannot reliably distinguish a typo from a different valid word. Punctuation comparison is sequence-based, not a full syntactic assessment. Speech rate, accent, audio quality, phoneme recognition, and speech-to-text accuracy are outside this module. Human review remains required for prompt, transcript, audio, and correction quality.
