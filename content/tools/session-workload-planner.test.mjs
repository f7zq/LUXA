import test from "node:test";
import assert from "node:assert/strict";
import { buildStudySession } from "./session-workload-planner.mjs";

const BASE = { today_utc: "2026-12-07", available_minutes: 45 };
const task = (id, role, minutes, extra = {}) => ({
  task_id: id, target_id: `target-${id}`, role, estimated_minutes: minutes,
  approved: true, prerequisites_met: true, available: true, atomic: true, ...extra,
});
const plan = (tasks, extra = {}) => buildStudySession({ ...BASE, tasks, ...extra });

test("overdue reviews are selected before new learning", () => {
  const result = plan([
    task("new", "mandatory-new-learning", 10, { path_rank: 1 }),
    task("review", "overdue-review", 10, { due_date: "2026-12-05" }),
  ]);
  assert.deepEqual(result.selected.map((x) => x.task_id), ["review", "new"]);
});

test("future review is excluded", () => {
  const result = plan([task("r", "overdue-review", 5, { due_date: "2026-12-08" })]);
  assert.equal(result.selected.length, 0);
  assert.equal(result.excluded[0].reason, "review-not-yet-due");
});

test("catch-up day never includes new learning", () => {
  const result = plan([
    task("r", "overdue-review", 10, { due_date: "2026-12-06" }),
    task("n", "mandatory-new-learning", 10, { path_rank: 1 }),
  ], { is_catchup_day: true });
  assert.deepEqual(result.selected.map((x) => x.task_id), ["r"]);
  assert.equal(result.excluded[0].reason, "new-learning-disabled-on-catchup-day");
});

test("backlog threshold recommends catch-up and caps new learning at zero", () => {
  const result = plan([
    task("r1", "overdue-review", 20, { due_date: "2026-12-06" }),
    task("r2", "required-remediation", 15),
    task("n", "mandatory-new-learning", 10, { path_rank: 1 }),
  ]);
  assert.equal(result.catchup_recommended, true);
  assert.equal(result.newLearningUsed, undefined);
  assert.equal(result.new_learning_minutes, 0);
});

test("large backlog is flagged overloaded", () => {
  const result = plan([
    task("r1", "overdue-review", 50, { due_date: "2026-12-06" }),
    task("r2", "required-remediation", 45),
  ]);
  assert.equal(result.backlog_status, "overloaded");
});

test("new learning is capped to 40 percent when backlog is manageable", () => {
  const result = plan([
    task("n1", "mandatory-new-learning", 15, { path_rank: 1 }),
    task("n2", "mandatory-new-learning", 10, { path_rank: 2 }),
    task("n3", "mandatory-new-learning", 10, { path_rank: 3 }),
  ]);
  assert.ok(result.new_learning_minutes <= 18);
  assert.deepEqual(result.selected.map((x) => x.task_id), ["n1"]);
});

test("mandatory tasks follow global path rank", () => {
  const result = plan([
    task("later", "mandatory-new-learning", 5, { path_rank: 20 }),
    task("first", "mandatory-new-learning", 5, { path_rank: 10 }),
  ], { target_minutes: 30 });
  assert.equal(result.selected[0].task_id, "first");
});

test("session capacity is never exceeded", () => {
  const result = plan([
    task("r1", "overdue-review", 20, { due_date: "2026-12-06" }),
    task("r2", "required-remediation", 20),
  ], { available_minutes: 25 });
  assert.ok(result.planned_minutes <= result.capacity_minutes);
});

test("tasks are not split when they do not fit", () => {
  const result = plan([task("long", "required-remediation", 30)], { available_minutes: 20 });
  assert.equal(result.selected.length, 0);
  assert.equal(result.deferred[0].task_id, "long");
});

test("duplicate targets are selected at most once", () => {
  const result = plan([
    task("r", "overdue-review", 5, { due_date: "2026-12-06", target_id: "same" }),
    task("m", "required-remediation", 5, { target_id: "same" }),
  ]);
  assert.equal(result.selected.length, 1);
  assert.equal(result.selected[0].task_id, "r");
  assert.ok(result.excluded.some((item) => item.task_id === "m" && item.reason === "duplicate-task-or-target"));
});

test("unapproved, prerequisite-blocked and non-atomic tasks are excluded", () => {
  const result = plan([
    task("a", "required-remediation", 5, { approved: false }),
    task("b", "required-remediation", 5, { prerequisites_met: false }),
    task("c", "required-remediation", 5, { atomic: false }),
  ]);
  assert.equal(result.excluded.length, 3);
});

test("task limit is enforced", () => {
  const result = plan([
    task("r1", "overdue-review", 2, { due_date: "2026-12-06" }),
    task("r2", "required-remediation", 2),
    task("r3", "unfinished-prior-day", 2),
  ], { max_tasks: 2 });
  assert.equal(result.selected.length, 2);
  assert.equal(result.deferred.length, 1);
});

test("unfinished previous-day work precedes mandatory new learning", () => {
  const result = plan([
    task("new", "mandatory-new-learning", 5, { path_rank: 1 }),
    task("unfinished", "unfinished-prior-day", 5),
  ]);
  assert.equal(result.selected[0].task_id, "unfinished");
});

test("invalid dates, capacity and task limits are rejected", () => {
  assert.throws(() => plan([], { today_utc: "2026-02-30" }), /valid calendar date/);
  assert.throws(() => plan([], { available_minutes: 0 }), /positive/);
  assert.throws(() => plan([], { max_tasks: -1 }), /non-negative integer/);
});

test("output is deterministic and exposes deferred work", () => {
  const tasks = [task("r", "overdue-review", 10, { due_date: "2026-12-06" })];
  assert.deepEqual(plan(tasks), plan(tasks));
  assert.ok(Array.isArray(plan(tasks).deferred));
});

test("priority wins duplicate-target conflicts regardless of input order", () => {
  const result = plan([
    task("new", "mandatory-new-learning", 5, { target_id: "same", path_rank: 1 }),
    task("review", "overdue-review", 5, { target_id: "same", due_date: "2026-12-06" }),
  ]);
  assert.equal(result.selected[0].task_id, "review");
  assert.ok(result.excluded.some((item) => item.task_id === "new" && item.reason === "duplicate-task-or-target"));
});
