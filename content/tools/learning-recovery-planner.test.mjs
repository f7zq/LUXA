import test from "node:test";
import assert from "node:assert/strict";
import { buildLearningRecoveryPlan } from "./learning-recovery-planner.mjs";

const planDays = Array.from({ length: 90 }, (_, i) => ({
  day: i + 1,
  pack_id: `LP-D${String(i + 1).padStart(2, "0")}`,
  phase: i < 10 ? "Foundation" : "A1",
  type: [7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77, 84].includes(i + 1)
    ? "catch-up-review" : i === 89 ? "final-performance-assessment" : "learning",
  target_minutes: 45,
}));
const input = (extra = {}) => ({
  today_utc: "2026-12-07",
  current_plan_day: 10,
  plan_days: planDays,
  day_records: Array.from({ length: 9 }, (_, i) => ({ day: i + 1, status: "completed" })),
  due_reviews: [],
  available_minutes: 90,
  ...extra,
});
const review = (id, dueAt, target = id) => ({
  review_id: id, target_id: target, due_at: dueAt, estimated_minutes: 5,
});

test("on-track learner can continue the current day", () => {
  const result = buildLearningRecoveryPlan(input());
  assert.equal(result.progress.status_band, "on-track");
  assert.equal(result.recovery.can_resume_current_plan, true);
  assert.equal(result.recovery.current_plan_action.day, 10);
});

test("oldest missed required day is recovered first", () => {
  const result = buildLearningRecoveryPlan(input({
    current_plan_day: 10,
    day_records: [{ day: 1, status: "completed" }, { day: 3, status: "completed" }, { day: 4, status: "completed" }, { day: 5, status: "completed" }, { day: 6, status: "completed" }, { day: 8, status: "completed" }, { day: 9, status: "completed" }],
  }));
  assert.equal(result.progress.missed_day_ids[0], 2);
  assert.equal(result.recovery.selected_recovery_packs[0].day, 2);
  assert.equal(result.recovery.new_learning_blocked, true);
  assert.equal(result.recovery.current_plan_action, null);
});

test("one recovery pack maximum per session even with a large backlog", () => {
  const result = buildLearningRecoveryPlan(input({
    day_records: [{ day: 1, status: "completed" }],
    current_plan_day: 10,
  }));
  assert.equal(result.recovery.selected_recovery_packs.length, 1);
  assert.equal(result.recovery.deferred_recovery_days.length, 6);
});

test("catch-up review days do not count as missed required learning", () => {
  const result = buildLearningRecoveryPlan(input({
    current_plan_day: 8,
    day_records: [1, 2, 3, 4, 5, 6].map((day) => ({ day, status: "completed" })),
  }));
  assert.equal(result.progress.missed_required_days, 0);
  assert.equal(result.recovery.can_resume_current_plan, true);
  assert.equal(result.recovery.current_plan_action.day, 8);
});

test("due reviews precede recovery pack and respect capacity", () => {
  const result = buildLearningRecoveryPlan(input({
    day_records: [{ day: 1, status: "completed" }],
    current_plan_day: 3,
    due_reviews: [review("r1", "2026-12-06T10:00:00Z"), review("r2", "2026-12-05T10:00:00Z")],
    available_minutes: 50,
  }));
  assert.equal(result.recovery.selected_due_reviews.length, 2);
  assert.equal(result.recovery.selected_recovery_packs.length, 0);
  assert.equal(result.recovery.deferred_recovery_days[0].reason, "insufficient-session-time");
});

test("future reviews are not scheduled", () => {
  const result = buildLearningRecoveryPlan(input({
    due_reviews: [review("future", "2026-12-08T10:00:00Z")],
  }));
  assert.equal(result.recovery.selected_due_reviews.length, 0);
  assert.equal(result.recovery.excluded_reviews[0].reason, "not-yet-due");
});

test("review ordering is oldest due first", () => {
  const result = buildLearningRecoveryPlan(input({
    due_reviews: [review("newer", "2026-12-06T10:00:00Z"), review("older", "2026-12-05T10:00:00Z")],
  }));
  assert.equal(result.recovery.selected_due_reviews[0].review_id, "older");
});

test("catch-up day itself is not counted as an incomplete learning pack", () => {
  const result = buildLearningRecoveryPlan(input({
    current_plan_day: 15,
    day_records: Array.from({ length: 13 }, (_, i) => ({ day: i + 1, status: "completed" })),
  }));
  assert.equal(result.progress.missed_day_ids.includes(14), false);
});

test("final performance assessment remains a required day", () => {
  const result = buildLearningRecoveryPlan(input({
    current_plan_day: 90,
    day_records: Array.from({ length: 89 }, (_, i) => ({ day: i + 1, status: "completed" })),
  }));
  assert.equal(result.progress.required_days_total, 78);
  assert.equal(result.progress.missed_day_ids.includes(89), false);
  assert.equal(result.recovery.current_plan_action.type, "final-performance-assessment");
});

test("completion does not imply mastery", () => {
  const result = buildLearningRecoveryPlan(input());
  assert.equal(result.invariants.completed_days_do_not_imply_mastery, true);
});

test("duplicate day records and duplicate plan days are rejected", () => {
  assert.throws(() => buildLearningRecoveryPlan(input({
    day_records: [{ day: 1, status: "completed" }, { day: 1, status: "completed" }],
  })), /duplicate completion record/);
  const broken = [...planDays];
  broken[1] = { ...broken[1], day: 1 };
  assert.throws(() => buildLearningRecoveryPlan(input({ plan_days: broken })), /duplicate plan day/);
});

test("invalid review records are reported rather than silently accepted", () => {
  const result = buildLearningRecoveryPlan(input({ due_reviews: [{ review_id: "bad" }] }));
  assert.equal(result.recovery.excluded_reviews[0].reason, "invalid-review-record");
});

test("status bands distinguish small and significant backlog", () => {
  const small = buildLearningRecoveryPlan(input({
    current_plan_day: 12,
    day_records: [{ day: 1, status: "completed" }, { day: 2, status: "completed" }, { day: 3, status: "completed" },
      { day: 4, status: "completed" }, { day: 5, status: "completed" }, { day: 6, status: "completed" },
      { day: 8, status: "completed" }, { day: 9, status: "completed" }, { day: 10, status: "completed" }],
  }));
  assert.equal(small.progress.status_band, "slightly-behind");
  const large = buildLearningRecoveryPlan(input({ current_plan_day: 20, day_records: [] }));
  assert.equal(large.progress.status_band, "significantly-behind");
});

test("invalid date, plan size, day index, and capacity are rejected", () => {
  assert.throws(() => buildLearningRecoveryPlan(input({ today_utc: "2026-02-30" })), /valid calendar date/);
  assert.throws(() => buildLearningRecoveryPlan(input({ plan_days: planDays.slice(1) })), /exactly 90/);
  assert.throws(() => buildLearningRecoveryPlan(input({ current_plan_day: 91 })), /from 1 to 90/);
  assert.throws(() => buildLearningRecoveryPlan(input({ available_minutes: 0 })), /positive/);
});

test("identical input produces identical output", () => {
  assert.deepEqual(buildLearningRecoveryPlan(input()), buildLearningRecoveryPlan(input()));
});

test("insufficient capacity defers oldest day once without duplicate backlog entries", () => {
  const result = buildLearningRecoveryPlan(input({
    current_plan_day: 10,
    day_records: [{ day: 1, status: "completed" }],
    available_minutes: 20,
  }));
  const ids = result.recovery.deferred_recovery_days.map((item) => item.day);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids[0], 2);
  assert.equal(result.recovery.deferred_recovery_days[0].reason, "insufficient-session-time");
});
