# Algorithm 48 — Skill Evidence, Mastery, and CEFR Progression

**Status:** Proposed specification; thresholds require calibration.  
**Scope:** Convert learner attempts into explainable, skill-specific evidence and progression recommendations.  
**Non-goal:** This algorithm does not issue official CEFR certification or infer an unassessed skill.

## 1. Inputs and trust boundary

Required server-resolved inputs:
- learner identity and current enrollment;
- stable activity/item ID and content version;
- skill and task type;
- server timestamp;
- response mode (recognition, recall, listening, reading, speaking, writing, pronunciation, interaction);
- correctness or rubric result, with scoring/rubric version;
- whether hints, answer reveals, or scaffolds were used;
- attempt ID and idempotency key;
- transfer-context ID where applicable.

The client may send a response and interaction metadata. It must not choose the learner ID, answer key, mastery state, XP, CEFR level, or final score.

## 2. Evidence dimensions

| Skill | Required evidence examples |
|---|---|
| Vocabulary | Meaning recognition, unaided recall, listening recognition, independent sentence use, delayed retrieval |
| Grammar | Form recognition, selection in context, sentence generation, transfer |
| Listening | Main idea, detail, speaker intent, inference, unseen audio |
| Reading | Main idea, detail, inference, vocabulary in context, tone when level-appropriate |
| Speaking | Task completion, intelligibility, fluency, language control, interaction |
| Writing | Task completion, organization, range, accuracy, register |
| Pronunciation | Sound discrimination, word production, connected speech, intelligibility |
| Interaction | Turn-taking, response relevance, clarification, repair |
| Creativity | Novel transfer, elaboration, purposeful original output |

Do not double-count a single response as independent proof of multiple primary skills. Secondary-skill tags are instructional metadata unless the task explicitly collects and scores separate evidence.

## 3. Evidence normalization

For each attempt:
1. Validate activity version and learner eligibility.
2. Resolve skill, task type, rubric, and answer key from approved server content.
3. Score objective items on the server.
4. For production tasks, store the rubric version, score, confidence, and review state.
5. Mark assisted evidence separately from independent evidence.
6. Mark evidence as valid, provisional, low-confidence, invalidated, or pending-human-review.
7. Emit one idempotent evidence event.

Missing evidence is not_assessed, never zero and never a pass.

## 4. Mastery state machine

Suggested states:
- not_seen
- learning
- practicing
- provisional
- mastered
- needs_recovery

Transitions:
- First valid attempt → learning.
- Repeated supported practice → practicing.
- Multiple independent successes across task types and contexts → provisional.
- Delayed success plus transfer evidence and required skill coverage → mastered.
- Repeated lapses or a critical prerequisite failure → needs_recovery.
- New contradictory evidence may downgrade mastery; preserve history and reason code.

A state transition must include an algorithm version and explainable reason code.

## 5. Decision policy

Do not use a single universal percentage formula for every skill. Instead:
- define skill-specific evidence requirements;
- separate objective scoring from human-rated production;
- weight unaided, delayed, and transfer evidence more strongly than hinted repetition;
- apply recency decay only after calibration;
- require more than one context for durable mastery;
- do not let vocabulary success substitute for listening, speaking, reading, or writing evidence.

Any numerical threshold is provisional until item analysis, reviewer agreement, and learner-pilot data support it.

## 6. Progression eligibility

A learner may continue practicing eligible skills while one skill is weak. A stage-level recommendation should:
- expose assessed and unassessed skills separately;
- identify prerequisites that genuinely block the next task;
- offer recovery tasks without locking unrelated content;
- avoid claiming CEFR progression from word counts or completion streaks;
- require independent evidence across core skills before a level-exit recommendation.

## 7. Output contract

Return a skill evidence summary containing: target ID, skill, state, total evidence count, independent evidence count, delayed success count, transfer success count, last evidence timestamp, confidence, reason codes, and algorithm version. Learner identity remains server-only in privileged projections.

## 8. Failure and safety behavior

- Missing or stale content version: reject with a recoverable content error.
- Missing rubric or unreviewed content: do not make a mastery decision.
- Low-confidence speech score: store as unscored/provisional and offer a non-audio alternative.
- Duplicate submission: return the original result; do not add evidence twice.
- Reviewer disagreement: preserve both reviews and route to adjudication; do not silently average incompatible rubric judgments.
- Deleted or withdrawn content: preserve historical attempt evidence but prevent new attempts against retired content.

## 9. Metrics and acceptance tests

Measure independent success, delayed retention, transfer success, mastery reversals, unassessed-skill rate, rubric agreement, and false mastery rate.

Required tests:
- recognition-only attempts never master speaking or writing;
- hinted attempts are marked assisted;
- delayed evidence is tied to the correct target/version;
- repeated submissions are idempotent;
- contradictory evidence preserves history and changes state with a reason;
- absent skill evidence remains unassessed;
- a weak skill does not freeze unrelated eligible learning;
- unreviewed or stale content cannot grant mastery.
