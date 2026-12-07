#!/usr/bin/env node
/**
 * Pure workload planner for LUXA study sessions.
 * No clock, network, storage, randomness, learner mutation, or content lookup.
 */
const DEFAULTS = Object.freeze({
  targetMinutes: 45,
  minimumTaskMinutes: 2,
  maximumSessionMinutes: 90,
  maximumTasks: 8,
  maximumNewLearningShare: 0.4,
  backlogCatchupThresholdMinutes: 30,
  backlogOverloadThresholdMinutes: 90,
});

const PRIORITY = Object.freeze({
  "overdue-review": 0,
  "required-remediation": 1,
  "unfinished-prior-day": 2,
  "mandatory-new-learning": 3,
});

function utcDay(value, label) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new TypeError(`${label} must be YYYY-MM-DD`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new TypeError(`${label} is not a valid calendar date`);
  }
  return date;
}

function isValidTask(task) {
  return task && typeof task.task_id === "string" && task.task_id.trim()
    && typeof task.target_id === "string" && task.target_id.trim()
    && Number.isFinite(task.estimated_minutes) && task.estimated_minutes > 0
    && Object.hasOwn(PRIORITY, task.role)
    && task.available !== false
    && task.approved === true
    && task.prerequisites_met === true
    && task.atomic !== false;
}

function compareTasks(a, b) {
  const priority = PRIORITY[a.role] - PRIORITY[b.role];
  if (priority) return priority;
  if (a.role === "overdue-review") {
    const aDue = Date.parse(`${a.due_date}T00:00:00Z`);
    const bDue = Date.parse(`${b.due_date}T00:00:00Z`);
    if (aDue !== bDue) return aDue - bDue;
  }
  if (a.role === "mandatory-new-learning") {
    const rankDelta = (a.path_rank ?? Number.MAX_SAFE_INTEGER) - (b.path_rank ?? Number.MAX_SAFE_INTEGER);
    if (rankDelta) return rankDelta;
  }
  return a.task_id.localeCompare(b.task_id);
}

/**
 * @param {object} input
 * @param {string} input.today_utc YYYY-MM-DD server-authoritative study date.
 * @param {number} input.available_minutes User-selected available session time.
 * @param {Array<object>} input.tasks Candidate tasks from trusted learning engines.
 * @param {boolean} [input.is_catchup_day] Whether the current plan day is a weekly catch-up day.
 * @param {number} [input.target_minutes] Desired session length.
 * @param {number} [input.max_tasks] Maximum selected task count.
 */
export function buildStudySession(input) {
  if (!input || typeof input !== "object") throw new TypeError("input is required");
  const today = utcDay(input.today_utc, "today_utc");
  if (!Array.isArray(input.tasks)) throw new TypeError("tasks must be an array");
  if (!Number.isFinite(input.available_minutes) || input.available_minutes <= 0) {
    throw new RangeError("available_minutes must be positive");
  }

  const target = input.target_minutes ?? DEFAULTS.targetMinutes;
  const maxTasks = input.max_tasks ?? DEFAULTS.maximumTasks;
  if (!Number.isFinite(target) || target <= 0 || target > DEFAULTS.maximumSessionMinutes) {
    throw new RangeError("target_minutes must be positive and no more than 90");
  }
  if (!Number.isInteger(maxTasks) || maxTasks < 0) throw new RangeError("max_tasks must be a non-negative integer");

  const capacity = Math.min(input.available_minutes, target, DEFAULTS.maximumSessionMinutes);
  const catchupDay = input.is_catchup_day === true;
  const valid = [];
  const excluded = [];
  for (const task of input.tasks) {
    if (!isValidTask(task)) {
      excluded.push({ task_id: task?.task_id ?? null, reason: "invalid-or-ineligible" });
      continue;
    }
    if (task.role === "overdue-review") {
      if (typeof task.due_date !== "string" || utcDay(task.due_date, "task.due_date") > today) {
        excluded.push({ task_id: task.task_id, reason: "review-not-yet-due" });
        continue;
      }
    }
    if (catchupDay && task.role === "mandatory-new-learning") {
      excluded.push({ task_id: task.task_id, reason: "new-learning-disabled-on-catchup-day" });
      continue;
    }
    valid.push(task);
  }

  // Deduplicate after priority sorting so a due review cannot lose to a
  // lower-priority candidate for the same target merely due to input order.
  valid.sort(compareTasks);
  const seenIds = new Set();
  const seenTargets = new Set();
  const deduplicated = [];
  for (const task of valid) {
    if (seenIds.has(task.task_id) || seenTargets.has(task.target_id)) {
      excluded.push({ task_id: task.task_id, reason: "duplicate-task-or-target" });
      continue;
    }
    seenIds.add(task.task_id);
    seenTargets.add(task.target_id);
    deduplicated.push(task);
  }
  valid.splice(0, valid.length, ...deduplicated);
  const backlogMinutes = valid
    .filter((task) => task.role !== "mandatory-new-learning")
    .reduce((sum, task) => sum + task.estimated_minutes, 0);
  const overload = backlogMinutes >= DEFAULTS.backlogOverloadThresholdMinutes;
  const catchupRecommended = catchupDay || backlogMinutes >= DEFAULTS.backlogCatchupThresholdMinutes;
  const newLearningCap = catchupDay || catchupRecommended
    ? 0
    : capacity * DEFAULTS.maximumNewLearningShare;

  const selected = [];
  const selectedIds = new Set();
  let used = 0;
  let newLearningUsed = 0;
  for (const task of valid) {
    if (selected.length >= maxTasks) break;
    const duration = Math.max(DEFAULTS.minimumTaskMinutes, task.estimated_minutes);
    if (used + duration > capacity) continue;
    if (task.role === "mandatory-new-learning" && newLearningUsed + duration > newLearningCap) continue;
    selected.push({
      task_id: task.task_id,
      target_id: task.target_id,
      role: task.role,
      estimated_minutes: duration,
      reason_code: task.role,
      atomic_group_id: task.atomic_group_id ?? null,
    });
    selectedIds.add(task.task_id);
    used += duration;
    if (task.role === "mandatory-new-learning") newLearningUsed += duration;
  }

  const selectedTargets = new Set(selected.map((task) => task.target_id));
  const deferred = valid
    .filter((task) => !selectedIds.has(task.task_id))
    .map((task) => ({ task_id: task.task_id, reason: selectedTargets.has(task.target_id) ? "target-already-selected" : "session-capacity-or-task-limit" }));

  return {
    session_date: input.today_utc,
    capacity_minutes: capacity,
    planned_minutes: used,
    remaining_minutes: Math.max(0, capacity - used),
    backlog_minutes: backlogMinutes,
    backlog_status: overload ? "overloaded" : catchupRecommended ? "catchup-recommended" : "manageable",
    catchup_recommended: catchupRecommended,
    new_learning_minutes: newLearningUsed,
    selected,
    deferred,
    excluded,
    invariants: {
      no_new_learning_on_catchup_day: catchupDay,
      completion_does_not_imply_mastery: true,
      tasks_are_atomic: true,
      deferred_tasks_are_not_deleted: true,
    },
  };
}
