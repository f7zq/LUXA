# LUXA — Learning Recovery & Progress Intelligence

**Status:** Proposed pure reference implementation; runtime integration pending  
**Version:** 1.0  
**Date:** 2026-12-07

## 1. Purpose and source of truth

This engine analyzes learner progress against the canonical 90-day plan and produces a conservative recovery session. It consumes the actual daily pack metadata in `content/learning_90_day_packs.json`; it does not generate a replacement curriculum or recalculate the calendar.

The caller supplies the current plan day, server-authoritative UTC date, trusted completion records, due review records, and available session minutes. The engine does not infer a learner's progress from login streaks, page views, activity starts, or unverified client events.

## 2. Required-day semantics

Only pack types `learning` and `final-performance-assessment` count as required learning days. The existing `catch-up-review` days are deliberately excluded from new-learning debt: missing a catch-up day does not create another content pack to complete.

Only required days strictly before `current_plan_day` count as missed. The current day is reported separately, so a learner is not considered late for today's work before completing it. Missing completion records remain incomplete.

## 3. Progress bands

- `on-track`: zero missed required days.
- `slightly-behind`: one or two missed required days.
- `behind`: three to five missed required days.
- `significantly-behind`: six or more missed required days.

The completion ratio is a count of explicitly completed required plan days divided by all required plan days. It is not a mastery percentage, CEFR score, or estimate of language proficiency.

## 4. Recovery policy

1. Include up to two due spaced reviews, most overdue first.
2. Recover at most one missed required daily pack per session.
3. Recover the oldest incomplete required day first.
4. Keep remaining missed days in a deferred list.
5. Do not recommend the current new-learning day while any earlier required day is incomplete.
6. Once the backlog is clear, offer the current canonical plan day; if it is a catch-up day, the plan metadata remains authoritative and no new content is introduced by this engine.
7. Never shift the plan calendar, mark a day complete, unlock a future day, or discard overdue work.

A recovery pack is atomic: it is selected whole or deferred whole. The available session budget is never exceeded.

## 5. Review and time semantics

The caller supplies `today_utc` as a server-authoritative calendar date. A review is due if its valid timestamp is no later than the end of that UTC date. Future reviews are excluded. Review records must carry stable review and target IDs and a positive duration estimate.

## 6. Mastery boundary

Completing a daily pack only contributes to plan progress. Word, grammar, listening, speaking, and other skill mastery remains owned by the evidence-based mastery engine. The recovery planner does not promote a learner's CEFR stage or infer mastery.

## 7. Verification

```bash
node --test content/tools/learning-recovery-planner.test.mjs
```

The 15 tests cover progress bands, oldest-first recovery, catch-up-day semantics, due-review priority, capacity, final assessment requirements, invalid inputs, and deterministic output.

## 8. Integration gate

Before runtime use, map the site's actual completion events and scheduler records to this contract, verify the server's plan-day calculation and UTC semantics, and test recovery on staging with learners who have partial, interrupted, or reset progress. No frontend, backend, database, or production learner record is changed by this reference delivery.
