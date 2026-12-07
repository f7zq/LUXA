# Algorithm 49 — Adaptive Pacing and Composite Daily Planner

**Status:** Proposed specification; requires learner pilot and runtime compatibility review.  
**Scope:** Plan a realistic daily learning workload while preserving the agreed 90-day structure, 6+1 weekly rhythm, and all source content IDs.  
**Non-goal:** This document does not modify the existing daily engine or publish the current proposed schedule.

## 1. Inputs

- Published curriculum version and immutable day manifest.
- Learner's Cairo-time enrollment date and current eligible day.
- Required and optional atomic activity IDs.
- Skill-level mastery/evidence summaries.
- Due spaced-repetition targets and lapse history.
- Prerequisite graph and activity dependencies.
- Estimated duration by activity and learner's observed completion time.
- Learner-selected available study time, if provided.
- Content/asset availability and review status.

## 2. Hard constraints

1. Never drop or silently truncate an atomic content ID.
2. Never expose a future day before the server-side Cairo day gate permits it.
3. Never count an activity as complete because it was opened or viewed.
4. Do not schedule unpublished or unreviewed content.
5. Do not let a single weak skill block unrelated eligible activities.
6. Keep required assessment and safety prerequisites intact.
7. Preserve historical attempts when a plan version changes.
8. No fixed 90-day B2 guarantee; recommend extension when evidence requires it.

## 3. Priority ordering

For an eligible day, order work using explicit classes:
1. Critical prerequisite recovery.
2. Overdue high-priority review.
3. Required new content.
4. Integrated skill performance.
5. Optional enrichment and social transfer.

Within each class, use prerequisite order and learner relevance. Do not optimize only for engagement, streaks, or time spent.

## 4. Workload estimation

Estimate each component using:
- reviewed author estimate;
- learner's rolling median and 90th-percentile time for similar tasks;
- reading/listening length;
- response complexity;
- required retry and feedback time.

Use conservative estimates for new task types. Display a realistic time range, not false precision.

If the estimated required load exceeds the learner's available time or validated daily budget:
- reduce optional enrichment first;
- move noncritical new items to later eligible days only through an approved plan version;
- preserve due reviews and critical prerequisites;
- recommend an extension when the fixed 90-day target cannot be achieved safely;
- never mark omitted items complete.

## 5. Composite pack model

A composite pack is a container of ordered sections; each section references one or more atomic activities. The number of sections may satisfy the current engine's 20-direct-activity limit while preserving all underlying IDs.

Each atomic activity retains:
- source ID and content version;
- required/optional status;
- primary skill;
- prerequisite IDs;
- completion evidence;
- estimated minutes;
- review priority.

A section can complete only after its required atomic activities complete. The pack cannot collapse all progress into one opaque boolean.

## 6. Weekly 6+1 behavior

Six learning days introduce or extend reviewed content. The seventh day is a flexible catch-up/review day.

Modes:
- on_track: consolidate due items and offer optional enrichment.
- catch_up: prioritize overdue required activities and near-term reviews.
- recovery: teach a missing prerequisite and retest in a fresh context.
- review_only: spaced review and short skill evidence checks.

The seventh day should not add a heavy new vocabulary quota. It may be used for recovery or rest when no urgent work exists.

## 7. Day completion and unlock

The server evaluates:
- all required sections completed;
- required assessment passed using server-held answer keys/rubric version;
- required core-skill evidence present;
- no unresolved critical prerequisite;
- current day eligibility in Africa/Cairo timezone.

Late completion unlocks the next day only at the next permitted Cairo calendar day, according to the existing owner-approved gate. The planner cannot override the gate.

## 8. Explainability

Every generated plan returns:
- selected mode;
- included activity IDs;
- deferred optional IDs and reason;
- required items preserved;
- estimated time range;
- skill gaps addressed;
- plan and algorithm version.

Never silently defer required content. Any required-content change needs a versioned curriculum edit and learner-progress compatibility plan.

## 9. Tests

- 62 source IDs are preserved even when grouped into fewer than 20 top-level sections.
- Missing content reference fails closed and identifies the broken ID.
- Duplicate activity IDs do not create duplicate completion credit.
- An optional item can be deferred without losing required progress.
- A critical prerequisite is prioritized over optional new material.
- Review backlog is bounded and does not starve all new learning.
- Learner with low speaking evidence can continue eligible reading tasks.
- Cairo midnight and late completion rules remain server-authoritative.
- A plan version change cannot erase attempts or mark deferred work completed.
- The planner recommends extension rather than fabricating a B2 pass when evidence is insufficient.
