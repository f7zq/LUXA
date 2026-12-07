#!/usr/bin/env node
/**
 * Deterministic, read-only next-activity coordinator for LUXA.
 *
 * The path engine supplies globally comparable path_rank values.
 * The scheduler supplies due_at. The mastery engine supplies mastery_state
 * and evidence-backed weak_dimensions. The mentor supplies approved
 * remediation candidates and route metadata.
 *
 * This module does not access a clock, network, database, random source,
 * learner profile, or content files. The caller supplies all inputs.
 */
const DEFAULTS = Object.freeze({
  maxRecommendations: 3,
  maxDueReviews: 2,
  maxRemediationItems: 1,
  unknownDurationMinutes: 10,
});

const EXCLUDED_STATES = new Set(["locked", "deferred", "invalidated"]);

function requireIsoUtc(value, label) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value)) {
    throw new TypeError(`${label} must be an ISO-8601 UTC timestamp ending in Z`);
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) throw new TypeError(`${label} is invalid`);
  return parsed;
}

function isEligible(candidate) {
  return candidate
    && typeof candidate.activity_id === "string"
    && candidate.activity_id.trim().length > 0
    && typeof candidate.target_id === "string"
    && candidate.target_id.trim().length > 0
    && typeof candidate.target_version === "string"
    && candidate.target_version.trim().length > 0
    && candidate.approved === true
    && candidate.prerequisites_met === true
    && candidate.required_assets_ready !== false
    && !EXCLUDED_STATES.has(candidate.state);
}

function stableId(a, b) {
  return a.activity_id.localeCompare(b.activity_id);
}

function durationOf(candidate, fallback) {
  const value = candidate.estimated_minutes;
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function recommendation(candidate, reason, nowMs, fallback) {
  const dueMs = candidate.due_at ? Date.parse(candidate.due_at) : null;
  return {
    activity_id: candidate.activity_id,
    target_id: candidate.target_id,
    target_version: candidate.target_version,
    activity_type: candidate.activity_type ?? "practice",
    reason_code: reason,
    estimated_minutes: durationOf(candidate, fallback),
    overdue_minutes: reason === "due-review" && Number.isFinite(dueMs)
      ? Math.max(0, Math.floor((nowMs - dueMs) / 60000))
      : 0,
    mastery_state: candidate.mastery_state ?? "unknown",
  };
}

/**
 * @param {object} input
 * @param {string} input.now_utc Server-authoritative UTC timestamp.
 * @param {Array<object>} input.candidates Candidate activities from approved engines.
 * @param {number} [input.max_recommendations]
 * @param {number} [input.max_due_reviews]
 * @param {number} [input.max_remediation_items]
 * @param {number|null} [input.available_minutes] Optional learner-selected session budget.
 * @returns {{recommendations: Array<object>, omitted: object, decision_trace: string[]}}
 */
export function recommendNextActivities(input) {
  if (!input || typeof input !== "object") throw new TypeError("input is required");
  const nowMs = requireIsoUtc(input.now_utc, "now_utc");
  if (!Array.isArray(input.candidates)) throw new TypeError("candidates must be an array");

  const limits = {
    maxRecommendations: input.max_recommendations ?? DEFAULTS.maxRecommendations,
    maxDueReviews: input.max_due_reviews ?? DEFAULTS.maxDueReviews,
    maxRemediationItems: input.max_remediation_items ?? DEFAULTS.maxRemediationItems,
    unknownDurationMinutes: DEFAULTS.unknownDurationMinutes,
  };
  for (const [key, value] of Object.entries(limits)) {
    if (!Number.isInteger(value) || value < 0) throw new RangeError(`${key} must be a non-negative integer`);
  }
  const budget = input.available_minutes ?? null;
  if (budget !== null && (!Number.isFinite(budget) || budget <= 0)) {
    throw new RangeError("available_minutes must be a positive number or null");
  }

  const seenActivities = new Set();
  const eligible = [];
  let rejected = 0;
  for (const candidate of input.candidates) {
    if (!isEligible(candidate)) { rejected += 1; continue; }
    if (seenActivities.has(candidate.activity_id)) continue;
    seenActivities.add(candidate.activity_id);
    eligible.push(candidate);
  }

  const dueReviews = eligible
    .filter((candidate) => candidate.activity_type === "review" || candidate.state === "review-due")
    .filter((candidate) => typeof candidate.due_at === "string" && requireIsoUtc(candidate.due_at, "candidate.due_at") <= nowMs)
    .sort((a, b) => {
      const overdueDelta = Date.parse(a.due_at) - Date.parse(b.due_at);
      return overdueDelta || stableId(a, b);
    });

  const remediation = eligible
    .filter((candidate) => candidate.recommendation_role === "remediation")
    .filter((candidate) => Array.isArray(candidate.addresses_dimensions)
      && candidate.addresses_dimensions.length > 0
      && Array.isArray(candidate.weak_dimensions)
      && candidate.weak_dimensions.some((dimension) => candidate.addresses_dimensions.includes(dimension)))
    .sort((a, b) => {
      const aCount = a.weak_dimensions.filter((d) => a.addresses_dimensions.includes(d)).length;
      const bCount = b.weak_dimensions.filter((d) => b.addresses_dimensions.includes(d)).length;
      return bCount - aCount || stableId(a, b);
    });

  const mandatory = eligible
    .filter((candidate) => candidate.recommendation_role === "next-mandatory"
      && candidate.state !== "completed"
      && candidate.mastery_state !== "mastered")
    .filter((candidate) => Number.isInteger(candidate.path_rank) && candidate.path_rank >= 0)
    .sort((a, b) => a.path_rank - b.path_rank || stableId(a, b));

  const selected = [];
  const selectedTargets = new Set();
  const selectedActivities = new Set();
  let spent = 0;
  const add = (candidate, reason) => {
    if (selected.length >= limits.maxRecommendations) return false;
    if (selectedActivities.has(candidate.activity_id) || selectedTargets.has(candidate.target_id)) return false;
    const item = recommendation(candidate, reason, nowMs, limits.unknownDurationMinutes);
    if (budget !== null && spent + item.estimated_minutes > budget) return false;
    selected.push(item);
    selectedActivities.add(candidate.activity_id);
    selectedTargets.add(candidate.target_id);
    spent += item.estimated_minutes;
    return true;
  };

  let reviewCount = 0;
  for (const candidate of dueReviews) {
    if (reviewCount >= limits.maxDueReviews || selected.length >= limits.maxRecommendations) break;
    if (add(candidate, "due-review")) reviewCount += 1;
  }

  let remediationCount = 0;
  for (const candidate of remediation) {
    if (remediationCount >= limits.maxRemediationItems || selected.length >= limits.maxRecommendations) break;
    if (add(candidate, "evidence-based-remediation")) remediationCount += 1;
  }

  for (const candidate of mandatory) {
    if (selected.length >= limits.maxRecommendations) break;
    add(candidate, "next-mandatory-path-target");
  }

  const trace = [
    `eligible_candidates:${eligible.length}`,
    `rejected_candidates:${rejected}`,
    `due_reviews_found:${dueReviews.length}`,
    `remediation_candidates_found:${remediation.length}`,
    `mandatory_candidates_found:${mandatory.length}`,
    `session_budget_minutes:${budget ?? "unlimited"}`,
    `selected_count:${selected.length}`,
  ];

  return {
    recommendations: selected,
    omitted: {
      duplicate_or_same_target: eligible.length - selectedActivities.size - dueReviews.length - remediation.length - mandatory.length < 0
        ? 0
        : Math.max(0, eligible.length - selectedActivities.size),
      rejected_or_unavailable: rejected,
      session_budget_minutes_remaining: budget === null ? null : Math.max(0, budget - spent),
    },
    decision_trace: trace,
  };
}
