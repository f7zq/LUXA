# Algorithm 41 — Vocabulary Acquisition

**Status:** Specification draft · **Version:** 1.0

## Purpose
Move vocabulary knowledge from recognition to recall and flexible use, tracking lexical senses rather than assuming one written form equals one meaning.

## Inputs
Canonical sense ID; lemma and part of speech; CEFR/source metadata; definition and translation; pronunciation; collocations; example contexts; learner evidence; review history; content quality status.

## Procedure
1. Resolve the target by sense ID, not spelling alone.
2. Verify prerequisites and avoid presenting near-duplicate senses as unrelated new words.
3. Introduce form, sound, meaning and one clear context.
4. Progress through recognition, cued recall, free recall, collocation choice and productive use.
5. Vary context and modality while preserving the target sense.
6. Record errors by dimension: form, meaning, pronunciation, collocation or usage.
7. Schedule spaced retrieval using evidence and forgetting estimates.
8. Mark a sense as robust only after successful delayed recall and transfer in a new context.

## Output
Sense-level acquisition state, evidence by knowledge dimension, confidence, next retrieval time and content version.

## Guardrails
Do not count exposure or page views as acquisition. Do not merge distinct senses or alter original CEFR metadata. Translation is support, not the only evidence of knowing a word.

## Metrics
Delayed recall, productive transfer, collocation accuracy, sense-confusion rate and retention after 7/30 days.

## Acceptance tests
- Homographs are tracked as separate senses.
- Exposure alone never marks mastery.
- Correct use in a new context counts as transfer evidence.
- Review spacing responds to performance.
- Original source metadata remains unchanged.
