import test from "node:test";
import assert from "node:assert/strict";
import { recommendNextActivities } from "./adaptive-learning-orchestrator.mjs";

const NOW = "2026-12-07T10:00:00Z";
const candidate = (overrides = {}) => ({
  activity_id: "activity-1",
  target_id: "word-one-sense-1",
  target_version: "v1",
  activity_type: "practice",
  state: "available",
  approved: true,
  prerequisites_met: true,
  required_assets_ready: true,
  mastery_state: "in-progress",
  estimated_minutes: 5,
  ...overrides,
});
const run = (candidates, extra = {}) => recommendNextActivities({
  now_utc: NOW, candidates, ...extra,
});

test("due review is prioritized before new mandatory content", () => {
  const result = run([
    candidate({ activity_id: "new", target_id: "new-target", recommendation_role: "next-mandatory", path_rank: 4 }),
    candidate({ activity_id: "review", target_id: "review-target", activity_type: "review", due_at: "2026-12-06T10:00:00Z" }),
  ]);
  assert.deepEqual(result.recommendations.map((item) => item.reason_code), ["due-review", "next-mandatory-path-target"]);
});

test("future reviews are not recommended as due", () => {
  const result = run([candidate({ activity_type: "review", due_at: "2026-12-08T10:00:00Z" })]);
  assert.equal(result.recommendations.length, 0);
});

test("overdue reviews sort most overdue first with stable tie break", () => {
  const result = run([
    candidate({ activity_id: "later", target_id: "t-later", activity_type: "review", due_at: "2026-12-06T10:00:00Z" }),
    candidate({ activity_id: "older", target_id: "t-older", activity_type: "review", due_at: "2026-12-05T10:00:00Z" }),
  ]);
  assert.equal(result.recommendations[0].activity_id, "older");
});

test("remediation must address an evidence-backed weak dimension", () => {
  const result = run([
    candidate({ activity_id: "bad", target_id: "bad-target", recommendation_role: "remediation",
      weak_dimensions: ["recall"], addresses_dimensions: ["listening_recognition"] }),
    candidate({ activity_id: "good", target_id: "good-target", recommendation_role: "remediation",
      weak_dimensions: ["recall"], addresses_dimensions: ["recall"] }),
  ]);
  assert.equal(result.recommendations[0].activity_id, "good");
  assert.equal(result.recommendations[0].reason_code, "evidence-based-remediation");
});

test("completed is not mistaken for mastered or unlocked next content", () => {
  const result = run([
    candidate({ state: "completed", recommendation_role: "next-mandatory", path_rank: 1 }),
    candidate({ activity_id: "later", target_id: "later", recommendation_role: "next-mandatory", path_rank: 2 }),
  ]);
  assert.equal(result.recommendations.length, 1);
  assert.equal(result.recommendations[0].activity_id, "later");
});

test("locked, deferred, invalidated, unapproved and unmet-prerequisite items are excluded", () => {
  const result = run([
    candidate({ state: "locked" }),
    candidate({ activity_id: "b", target_id: "b", state: "deferred" }),
    candidate({ activity_id: "c", target_id: "c", state: "invalidated" }),
    candidate({ activity_id: "d", target_id: "d", approved: false }),
    candidate({ activity_id: "e", target_id: "e", prerequisites_met: false }),
  ]);
  assert.equal(result.recommendations.length, 0);
  assert.equal(result.omitted.rejected_or_unavailable, 5);
});

test("same activity IDs and same target versions are never recommended twice", () => {
  const result = run([
    candidate({ activity_id: "same", target_id: "same-target", recommendation_role: "next-mandatory", path_rank: 1 }),
    candidate({ activity_id: "same", target_id: "duplicate-target", recommendation_role: "next-mandatory", path_rank: 2 }),
    candidate({ activity_id: "other", target_id: "same-target", recommendation_role: "next-mandatory", path_rank: 3 }),
  ]);
  assert.equal(result.recommendations.length, 1);
});

test("path rank, not unit-local path_order, determines mandatory order", () => {
  const result = run([
    candidate({ activity_id: "z", target_id: "z", recommendation_role: "next-mandatory", path_rank: 20, path_order: 1 }),
    candidate({ activity_id: "a", target_id: "a", recommendation_role: "next-mandatory", path_rank: 10, path_order: 99 }),
  ]);
  assert.equal(result.recommendations[0].activity_id, "a");
});

test("session budget prevents recommendations that exceed selected time", () => {
  const result = run([
    candidate({ activity_id: "r", target_id: "r", activity_type: "review", due_at: "2026-12-06T10:00:00Z", estimated_minutes: 8 }),
    candidate({ activity_id: "n", target_id: "n", recommendation_role: "next-mandatory", path_rank: 1, estimated_minutes: 8 }),
  ], { available_minutes: 10 });
  assert.deepEqual(result.recommendations.map((item) => item.activity_id), ["r"]);
  assert.equal(result.omitted.session_budget_minutes_remaining, 2);
});

test("review limit and total recommendation limit are enforced", () => {
  const result = run([
    ...[1, 2, 3].map((n) => candidate({ activity_id: `r${n}`, target_id: `rt${n}`, activity_type: "review", due_at: "2026-12-06T10:00:00Z" })),
    candidate({ activity_id: "next", target_id: "next", recommendation_role: "next-mandatory", path_rank: 1 }),
  ], { max_due_reviews: 1, max_recommendations: 2 });
  assert.deepEqual(result.recommendations.map((item) => item.activity_id), ["r1", "next"]);
});

test("timestamps must be UTC and valid", () => {
  assert.throws(() => run([], { now_utc: "2026-12-07T12:00:00+02:00" }), /UTC timestamp/);
  assert.throws(() => run([candidate({ activity_type: "review", due_at: "not-a-date" })]), /UTC timestamp/);
});

test("invalid limits and time budgets are rejected", () => {
  assert.throws(() => run([], { max_recommendations: -1 }), /non-negative integer/);
  assert.throws(() => run([], { available_minutes: 0 }), /positive number/);
});

test("output is deterministic for identical inputs", () => {
  const input = [candidate({ activity_id: "n", target_id: "n", recommendation_role: "next-mandatory", path_rank: 1 })];
  assert.deepEqual(run(input), run(input));
});
