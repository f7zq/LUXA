# 45 — Localization & Translation Delivery

**Status:** Specification draft. Translation supports comprehension; it must not silently replace the source learning target.

## Locale model
Store UI locale, learning-content language, preferred explanation language, and pronunciation accent preference as separate settings. Use BCP 47 locale tags and explicit fallback chains. Arabic UI is RTL; English learning content remains LTR where appropriate.

## Content representation
Each translatable resource has stable content ID, source locale, source revision, translation locale, translation revision, status, translator/reviewer, and provenance. Official curriculum translations require editorial review. Machine translation is marked as such until reviewed.

## Selection algorithm
Resolve exact locale → approved regional variant → approved base language → source language. Return selected locale and fallback reason. Do not mix sentence fragments from different revisions. Never translate proper names, phonetic notation, or assessment target text unless the activity explicitly asks for translation.

## Learning integrity
For listening, reading, and assessment tasks, preserve the intended target language. Hints/explanations may use the learner's preferred language, but must be separated from scored prompts. Translation exposure and answer reveal are recorded as assistance level, not counted as unaided mastery.

## RTL/LTR rendering contract
Provide direction metadata per content field, not just page-level direction. Preserve punctuation, numerals, IPA, URLs, and embedded English examples with correct isolation. Backend returns semantic text and direction hints; frontend owns rendering.

## Tests
Missing translation falls back deterministically; unreviewed translation not labeled official; mixed revisions rejected; RTL text preserves IPA; target-language assessment not translated accidentally; machine translation provenance visible; assistance affects evidence.

## Dependencies
Content CMS, learner preferences, curriculum, assessment, search analyzers, analytics, localization QA.
