# Algorithm 28 — Game Fairness and Matchmaking

**Status:** Specification draft · **Version:** 1.0 · **Scope:** Independent educational-engine contract  
**Depends on:** 08 Educational Games, 17 Calibration & Pilot, 18 Accessibility, 23 Integrity & Anti-Cheat, 30 Moderation

## 1. Purpose
Create fair, level-appropriate learning competitions that reward demonstrated skill and improvement rather than device speed, connectivity advantage, pay status or exploitative repetition.

## 2. Inputs
Game definition and version; learning objective; participant consent; stage/skill evidence bands; latency band; accessibility accommodations; prior match history; game-specific scoring rubric; integrity signals; room rules.

## 3. Match eligibility
Require compatible game versions, valid enrollment/room access, age-appropriate settings and explicit participation. Match on broad skill bands and selected game mode, not exact private learner profiles. Provide solo or asynchronous alternatives where fair realtime matching is unavailable.

## 4. Fairness procedure
1. Validate game configuration and item pool.
2. Select equivalent difficulty distributions for all players.
3. Randomize item order using server-controlled seed where needed.
4. Normalize score by valid opportunities and rubric—not raw tap speed alone.
5. Apply latency tolerance and accessibility-adjusted timing where the game depends on speed.
6. Detect impossible event rates, replayed submissions and answer leakage.
7. Separate practice feedback from competitive ranking.
8. Resolve ties using learning-quality criteria or declare a tie; never invent a winner.

## 5. Scoring
Prefer correctness, explanation quality, completion and improvement. Speed is a bounded secondary component only when explicitly part of the learning objective. Publish scoring rules before the round. Premium status, purchases and social popularity must not affect score or matchmaking.

## 6. Anti-cheat and appeals
Use server-authoritative state, signed round identifiers, nonce/idempotency checks and rate limits. Flag anomalies for review rather than automatically punishing on a single weak signal. Provide an appeal path and preserve evidence under retention rules.

## 7. Outputs
Match ID, participant IDs, game/rules version, difficulty band, randomized seed reference, per-round authoritative events, score breakdown, integrity status and appeal reference. Do not expose anti-cheat thresholds to clients.

## 8. Metrics
Skill gain, completion, rematch satisfaction, disconnect fairness, disputed outcomes, anomaly false-positive rate and participation balance.

## 9. Acceptance tests
- Equivalent item difficulty is used across a match.
- Client score manipulation cannot change authoritative score.
- High latency does not automatically imply cheating.
- Paid status cannot alter score or match access unless the game is explicitly disabled by owner policy.
- Accessibility settings are honored without exposing diagnoses.
- Appeals can reverse an incorrect integrity decision.
