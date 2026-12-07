#!/usr/bin/env node
/**
 * Pure progress-gap analyzer and gradual recovery planner for the LUXA 90-day plan.
 * The caller supplies canonical plan days and trusted completion/review state.
 * This module does not read time, storage, network, or mutate learner records.
 */
const DEFAULTS = Object.freeze({
  maximumMissedPacksPerSession: 1,
  maximumDueReviewsPerSession: 2,
  minimumTaskMinutes: 2,
});

const REQUIRED_TYPES = new Set(["learning", "final-performance-assessment"]);

function parseUtcDate(value, label) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new TypeError(`${label} must be YYYY-MM-DD`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new TypeError(`${label} is not a valid calendar date`);
  }
  return date;
}

function validatePlanDays(planDays) {
  if (!Array.isArray(planDays) || planDays.length !== 90) {
    throw new TypeError("plan_days must contain exactly 90 canonical day records");
  }
  const map = new Map();
  for (const day of planDays) {
    if (!day || !Number.isInteger(day.day) || day.day < 1 || day.day > 90
      || typeof day.pack_id !== "string" || !day.pack_id
      || typeof day.type !== "string"
      || !Number.isFinite(day.target_minutes) || day.target_minutes <= 0) {
      throw new TypeError("each plan day needs day, pack_id, type, and positive target_minutes");
    }
    if (map.has(day.day)) throw new TypeError(`duplicate plan day ${day.day}`);
    map.set(day.day, day);
  }
  for (let day = 1; day <= 90; day += 1) {
    if (!map.has(day)) throw new TypeError(`missing canonical plan day ${day}`);
  }
  return map;
}

function statusMap(records) {
  if (!Array.isArray(records)) throw new TypeError("day_records must be an array");
  const map = new Map();
  for (const record of records) {
    if (!record || !Number.isInteger(record.day) || record.day < 1 || record.day > 90
      || !["completed", "in-progress", "not-started", "locked"].includes(record.status)) {
      throw new TypeError("invalid day completion record");
    }
    if (map.has(record.day)) throw new TypeError(`duplicate completion record for day ${record.day}`);
    map.set(record.day, record.status);
  }
  return map;
}

/**
 * Analyze progress and construct a conservative recovery session.
 * @param {object} input
 * @param {string} input.today_utc Server-authoritative YYYY-MM-DD.
 * @param {number} input.current_plan_day Current position in the canonical 90-day plan.
 * @param {Array<object>} input.plan_days Canonical daily pack metadata from learning_90_day_packs.json.
 * @param {Array<object>} input.day_records Trusted per-day completion status.
 * @param {Array<object>} [input.due_reviews] Trusted due reviews with review_id, target_id, due_at, estimated_minutes.
 * @param {number} input.available_minutes Available session time.
 */
export function buildLearningRecoveryPlan(input) {
  if (!input || typeof input !== "object") throw new TypeError("input is required");
  parseUtcDate(input.today_utc, "today_utc");
  if (!Number.isInteger(input.current_plan_day) || input.current_plan_day < 1 || input.current_plan_day > 90) {
    throw new RangeError("current_plan_day must be an integer from 1 to 90");
  }
  if (!Number.isFinite(input.available_minutes) || input.available_minutes <= 0) {
    throw new RangeError("available_minutes must be positive");
  }
  const plan = validatePlanDays(input.plan_days);
  const records = statusMap(input.day_records ?? []);
  const reviews = input.due_reviews ?? [];
  if (!Array.isArray(reviews)) throw new TypeError("due_reviews must be an array");

  const requiredDays = [...plan.values()].filter((day) => REQUIRED_TYPES.has(day.type));
  const completedRequired = requiredDays.filter((day) => records.get(day.day) === "completed");
  const pastRequired = requiredDays.filter((day) => day.day < input.current_plan_day);
  const missed = pastRequired
    .filter((day) => records.get(day.day) !== "completed")
    .sort((a, b) => a.day - b.day);
  const currentDay = plan.get(input.current_plan_day);
  const currentCompleted = records.get(currentDay.day) === "completed";

  const status = missed.length === 0 ? "on-track"
    : missed.length <= 2 ? "slightly-behind"
      : missed.length <= 5 ? "behind" : "significantly-behind";

  const due = [];
  const excludedReviews = [];
  const seenReviewIds = new Set();
  const seenTargets = new Set();
  const now = Date.parse(`${input.today_utc}T23:59:59.999Z`);
  for (const review of reviews) {
    if (!review || typeof review.review_id !== "string" || !review.review_id
      || typeof review.target_id !== "string" || !review.target_id
      || typeof review.due_at !== "string" || !Number.isFinite(Date.parse(review.due_at))
      || !Number.isFinite(review.estimated_minutes) || review.estimated_minutes <= 0) {
      excludedReviews.push({ review_id: review?.review_id ?? null, reason: "invalid-review-record" });
      continue;
    }
    if (Date.parse(review.due_at) > now) {
      excludedReviews.push({ review_id: review.review_id, reason: "not-yet-due" });
      continue;
    }
    if (seenReviewIds.has(review.review_id) || seenTargets.has(review.target_id)) {
      excludedReviews.push({ review_id: review.review_id, reason: "duplicate-review-or-target" });
      continue;
    }
    seenReviewIds.add(review.review_id);
    seenTargets.add(review.target_id);
    due.push(review);
  }
  due.sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at)
    || a.review_id.localeCompare(b.review_id));

  const capacity = input.available_minutes;
  let spent = 0;
  const selectedReviews = [];
  for (const review of due) {
    if (selectedReviews.length >= DEFAULTS.maximumDueReviews) break;
    if (spent + Math.max(DEFAULTS.minimumTaskMinutes, review.estimated_minutes) > capacity) continue;
    const minutes = Math.max(DEFAULTS.minimumTaskMinutes, review.estimated_minutes);
    selectedReviews.push({
      review_id: review.review_id,
      target_id: review.target_id,
      estimated_minutes: minutes,
      reason_code: "due-spaced-review",
    });
    spent += minutes;
  }

  const selectedRecoveryPacks = [];
  const deferredRecoveryDays = [];
  const recoveryBlocked = missed.length > 0;
  if (recoveryBlocked) {
    const oldest = missed[0];
    const duration = Math.max(DEFAULTS.minimumTaskMinutes, oldest.target_minutes);
    if (selectedRecoveryPacks.length < DEFAULTS.maximumMissedPacksPerSession && spent + duration <= capacity) {
      selectedRecoveryPacks.push({
        day: oldest.day,
        pack_id: oldest.pack_id,
        phase: oldest.phase ?? null,
        estimated_minutes: duration,
        reason_code: "oldest-incomplete-required-day",
      });
      spent += duration;
    }
    for (const day of missed.slice(selectedRecoveryPacks.length)) {
      deferredRecoveryDays.push({ day: day.day, pack_id: day.pack_id, reason: "gradual-recovery-one-pack-per-session" });
    }
    if (missed.length > 0 && selectedRecoveryPacks.length === 0) {
      deferredRecoveryDays.unshift({ day: missed[0].day, pack_id: missed[0].pack_id, reason: "insufficient-session-time" });
    }
  }

  const canResumeCurrentPlan = missed.length === 0;
  const currentAction = canResumeCurrentPlan && !currentCompleted
    ? {
        day: currentDay.day,
        pack_id: currentDay.pack_id,
        type: currentDay.type,
        estimated_minutes: currentDay.target_minutes,
        reason_code: currentDay.type === "catch-up-review" ? "scheduled-catchup-day" : "current-plan-day",
      }
    : null;

  return {
    today_utc: input.today_utc,
    current_plan_day: input.current_plan_day,
    progress: {
      required_days_total: requiredDays.length,
      required_days_completed: completedRequired.length,
      completion_ratio: Number((completedRequired.length / requiredDays.length).toFixed(4)),
      missed_required_days: missed.length,
      missed_day_ids: missed.map((day) => day.day),
      current_day_completed: currentCompleted,
      status_band: status,
    },
    recovery: {
      selected_due_reviews: selectedReviews,
      selected_recovery_packs: selectedRecoveryPacks,
      deferred_recovery_days: deferredRecoveryDays,
      current_plan_action: currentAction,
      can_resume_current_plan: canResumeCurrentPlan,
      new_learning_blocked: recoveryBlocked,
      planned_minutes: spent,
      remaining_minutes: Math.max(0, capacity - spent),
      excluded_reviews: excludedReviews,
    },
    decision_trace: [
      `required_days_completed:${completedRequired.length}/${requiredDays.length}`,
      `missed_required_days:${missed.length}`,
      `due_reviews_selected:${selectedReviews.length}`,
      `recovery_packs_selected:${selectedRecoveryPacks.length}`,
      `current_plan_resumable:${canResumeCurrentPlan}`,
    ],
    invariants: {
      catchup_review_days_do_not_count_as_new_learning_debt: true,
      completed_days_do_not_imply_mastery: true,
      no_future_day_is_unlocked_by_this_planner: true,
      no_plan_day_is_automatically_shifted: true,
      deferred_days_are_preserved: true,
    },
  };
}
