# Algorithm 29 — User-Generated Content (UGC) Learning Pipeline

**Status:** Specification draft · **Version:** 1.0 · **Scope:** Independent content contract  
**Depends on:** 12 Audio & Visual Pipeline, 13 Content Quality Gate, 14 Question Bank, 18 Accessibility, 23 Integrity & Anti-Cheat, 30 Moderation

## 1. Purpose
Allow learners and educators to create posts, vocabulary cards, quizzes, stories, audio practice and study resources while preventing unreviewed user submissions from becoming canonical curriculum.

## 2. Content states
`DRAFT → SUBMITTED → AUTOMATED_CHECKS → HUMAN_REVIEW (when required) → APPROVED → PUBLISHED`
Alternative states: NEEDS_REVISION, REJECTED, QUARANTINED, REMOVED, EXPIRED. User publication and curriculum promotion are separate permissions and workflows.

## 3. Inputs
Creator identity/role; content type; payload; language and CEFR claim; attribution/source/license; media references; intended audience; accessibility fields; consent/age metadata; edit history.

## 4. Pipeline
1. Validate schema, size, encoding and ownership of media.
2. Scan malware and verify media signatures; strip sensitive metadata where appropriate.
3. Detect duplicates, spam, prohibited content and suspicious automation.
4. Check language quality, answer-key consistency, CEFR claim evidence, attribution and rights.
5. Generate accessibility review tasks (captions, transcript, alt text, readable contrast).
6. Route risk/educational claims to qualified human review.
7. Publish only after all required gates pass.
8. Keep version history and allow creator corrections/appeals.
9. If a published item is later reported, quarantine or limit distribution according to risk while preserving review evidence.

## 5. Canonical learning boundary
UGC may be shared socially without becoming part of the official learning path. Curriculum ingestion requires explicit editorial approval, source traceability, stable item IDs, CEFR review, assessment validation and a separate release decision. Never let a user submission alter another learner's plan automatically.

## 6. Attribution and rights
Require creator ownership or a compatible license for all text, images, audio and translations. Store attribution and license evidence. Do not accept “found online” as a license. Provide takedown and counter-notice workflows where applicable.

## 7. Outputs
Content ID/version; state; automated check results; reviewer decisions; moderation references; rights metadata; publication scope; curriculum eligibility flag. The eligibility flag is not an approval by itself.

## 8. Metrics
Review turnaround, revision acceptance, rights incidents, report rate, duplicate rate, accessibility completion and post-publication correction rate.

## 9. Acceptance tests
- A submitted quiz cannot publish before required checks.
- A social post cannot enter canonical curriculum without editorial approval.
- Missing rights metadata blocks media publication.
- Quarantined items disappear from recommendation/feed candidates.
- Edits create auditable versions.
- Creator deletion follows retention/legal-hold policy without breaking unrelated content.
