# Algorithm 30 — Content Moderation and Safety Routing

**Status:** Specification draft · **Version:** 1.0 · **Scope:** Independent safety contract  
**Depends on:** 13 Content Quality Gate, 18 Accessibility, 23 Integrity & Anti-Cheat, 26 Messaging & Realtime, 29 UGC

## 1. Purpose
Protect learners and the community through consistent moderation decisions, human escalation, appeals and age-aware safeguards. Moderation is a safety workflow, not an engagement-ranking feature.

## 2. Inputs
Content/message/report IDs; reporter and target context; visibility and age policy; language/media type; automated classifier signals with confidence; prior enforcement history; applicable community rules; evidence and timestamps.

## 3. Decision classes
ALLOW; LIMIT_REACH; AGE_RESTRICT; HOLD_FOR_REVIEW; REMOVE; ACCOUNT_RESTRICT; ESCALATE_URGENTLY. Exact actions depend on policy and confidence. Automated models may triage but must not make irreversible high-impact decisions alone.

## 4. Processing
1. Apply immediate hard blocks for clearly disallowed content according to policy.
2. Normalize text/media safely without altering original evidence.
3. Run language-aware detection and report-context analysis.
4. Evaluate severity, confidence, repetition, target vulnerability and potential immediacy.
5. Route ambiguous or high-impact cases to trained human review.
6. Apply least-restrictive effective action; protect targets and reporter privacy.
7. Notify affected users with clear policy reason and appeal route, except where notification creates a safety risk.
8. Preserve minimal evidence and decision audit trail under retention policy.
9. Reassess after appeal or new evidence.

## 5. Appeals and reviewer quality
Provide accessible appeals, independent review for severe decisions, reviewer calibration and conflict-of-interest controls. Track false positives/negatives by language and content type. Do not use popularity, premium status or social rank as evidence of policy compliance.

## 6. Learning-specific safety
Protect minors in peer practice; prohibit public disclosure of private scores/weaknesses; label educational misinformation; escalate dangerous instructional content; keep adult/child interaction boundaries explicit. Never expose private learning analytics in moderation notices.

## 7. Output
Case ID, action, scope, policy version, confidence band, reviewer/automation provenance, appeal deadline, evidence reference and audit timestamp. Do not reveal classifier thresholds or sensitive reporter data.

## 8. Metrics
Time to urgent triage, resolution time, appeal overturn rate, repeat harm, false-positive rate, language parity and reviewer consistency.

## 9. Acceptance tests
- Urgent reports are prioritized independently of engagement.
- Ambiguous cases route to human review.
- Severe enforcement has an appeal path.
- Blocked content is excluded from feeds, recommendations and search.
- Reporter identity is not disclosed to the reported user.
- Moderation outcomes are consistent across supported languages.
