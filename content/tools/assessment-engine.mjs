/**
 * LUXA Assessment Engine — deterministic reference implementation.
 * Pure functions only: no learner store, network, clock, or answer-key exposure.
 */

const CORE_SKILLS = ["reading", "listening", "writing", "speaking"];

function requiredString(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(`${field} must be a non-empty string`);
  return value;
}

function stableHash(value) {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function hasValidKey(item) {
  if (item.key_valid !== true) return false;
  if (item.task_type === "single-choice") {
    const options = item.options;
    return Array.isArray(options) && options.length >= 2
      && options.every((x) => typeof x === "string" && x.trim())
      && new Set(options).size === options.length
      && Number.isInteger(item.answer_index)
      && item.answer_index >= 0 && item.answer_index < options.length;
  }
  if (item.task_type === "short-answer") {
    return Array.isArray(item.accepted_answers) && item.accepted_answers.length > 0
      && item.accepted_answers.every((x) => typeof x === "string" && x.trim());
  }
  if (item.task_type === "production") {
    return typeof item.rubric_id === "string" && !!item.rubric_id.trim()
      && typeof item.rubric_version === "string" && !!item.rubric_version.trim();
  }
  return item.task_type === "true-false" && typeof item.answer === "boolean";
}

function candidateExclusion(item, request, selectedIds, selectedContexts) {
  if (!item || item.status !== "approved" || item.review_valid !== true) return "not-approved";
  if (!item.item_id || !item.item_version) return "invalid-item-version";
  if (item.level !== request.level) return "level-mismatch";
  if (!Array.isArray(item.target_ids) || !item.target_ids.some((id) => request.target_ids.includes(id))) return "target-mismatch";
  if (!request.required_dimensions.includes(item.dimension)) return "dimension-mismatch";
  if (item.assets_ready !== true) return "required-asset-unavailable";
  if (!hasValidKey(item)) return "invalid-answer-key";
  if (selectedIds.has(item.item_id)) return "duplicate-in-assessment";
  if ((request.exposed_item_versions ?? []).includes(`${item.item_id}@${item.item_version}`)) return "exposure-cooldown";
  if (request.retest === true && (request.prior_item_versions ?? []).includes(`${item.item_id}@${item.item_version}`)) return "prior-item-version";
  if (request.require_new_context === true && selectedContexts.has(item.context_id)) return "repeated-context";
  if (request.retest === true && request.prior_context_ids?.includes(item.context_id)) return "reused-prior-context";
  if (item.task_type === "single-choice" && item.single_key_valid !== true) return "invalid-distractors-or-key";
  if (request.locale && !(item.locales ?? []).includes(request.locale)) return "unsupported-locale";
  if ((request.accessibility_requirements ?? []).some((need) => !(item.accessibility ?? []).includes(need))) return "accessibility-mismatch";
  return null;
}

function safeLearnerItem(item) {
  const { answer_index, answer, accepted_answers, key_valid, single_key_valid, review_valid, ...safe } = item;
  return safe;
}

/**
 * Select a deterministic, coverage-first item set.
 * Candidate schema is deliberately supplied by the caller; no production schema is assumed.
 */
export function assembleAssessment({ request, candidates }) {
  if (!request || typeof request !== "object") throw new TypeError("request is required");
  requiredString(request.assessment_id, "assessment_id");
  requiredString(request.level, "level");
  requiredString(request.policy_version, "policy_version");
  requiredString(request.seed, "seed");
  if (!Array.isArray(request.target_ids) || !Array.isArray(request.required_dimensions)
    || !Array.isArray(candidates) || !Number.isInteger(request.requested_item_count)
    || request.requested_item_count < 1) throw new TypeError("invalid assessment request or candidates");
  if (new Set(request.required_dimensions).size !== request.required_dimensions.length) {
    throw new TypeError("required_dimensions must be unique");
  }
  const selected = [];
  const selectedIds = new Set();
  const selectedContexts = new Set();
  const exclusions = {};
  const pool = [];

  for (const item of candidates) {
    const reason = candidateExclusion(item, request, selectedIds, selectedContexts);
    if (reason) exclusions[reason] = (exclusions[reason] ?? 0) + 1;
    else pool.push(item);
  }

  const counts = Object.fromEntries(request.required_dimensions.map((dimension) => [dimension, 0]));
  const ranked = pool.map((item) => ({
    item,
    tie: stableHash(`${request.seed}|${item.item_id}@${item.item_version}|${request.policy_version}`),
  }));
  const selectedContextsForRanking = new Set();
  while (selected.length < request.requested_item_count && ranked.length) {
    ranked.sort((a, b) => {
      const deficitA = counts[a.item.dimension] === 0 ? 1 : 0;
      const deficitB = counts[b.item.dimension] === 0 ? 1 : 0;
      if (deficitA !== deficitB) return deficitB - deficitA;
      const dueA = (request.due_or_weak_target_ids ?? []).some((id) => a.item.target_ids.includes(id)) ? 1 : 0;
      const dueB = (request.due_or_weak_target_ids ?? []).some((id) => b.item.target_ids.includes(id)) ? 1 : 0;
      if (dueA !== dueB) return dueB - dueA;
      const recentA = Number.isFinite(a.item.last_exposed_at_ms) ? a.item.last_exposed_at_ms : Number.NEGATIVE_INFINITY;
      const recentB = Number.isFinite(b.item.last_exposed_at_ms) ? b.item.last_exposed_at_ms : Number.NEGATIVE_INFINITY;
      if (recentA !== recentB) return recentA - recentB;
      const exposureA = Number.isFinite(a.item.recent_exposure_count) ? a.item.recent_exposure_count : 0;
      const exposureB = Number.isFinite(b.item.recent_exposure_count) ? b.item.recent_exposure_count : 0;
      if (exposureA !== exposureB) return exposureA - exposureB;
      const noveltyA = selectedContextsForRanking.has(a.item.context_id) ? 0 : 1;
      const noveltyB = selectedContextsForRanking.has(b.item.context_id) ? 0 : 1;
      if (noveltyA !== noveltyB) return noveltyB - noveltyA;
      return a.tie - b.tie || a.item.item_id.localeCompare(b.item.item_id);
    });
    const chosen = ranked.shift().item;
    selected.push(chosen);
    selectedIds.add(chosen.item_id);
    if (chosen.context_id) {
      selectedContexts.add(chosen.context_id);
      selectedContextsForRanking.add(chosen.context_id);
    }
    counts[chosen.dimension] += 1;
  }

  const missing = request.required_dimensions.filter((dimension) => counts[dimension] === 0);
  const status = missing.length || selected.length < request.requested_item_count
    ? "insufficient-item-pool" : "ready";
  return {
    status,
    assessment_id: request.assessment_id,
    selected_items: selected.map(safeLearnerItem),
    coverage: counts,
    missing_dimensions: missing,
    excluded_candidate_counts: exclusions,
    selection_policy_version: request.policy_version,
    selection_trace: selected.map((item, index) => `${index + 1}:${item.item_id}@${item.item_version}`),
    answer_keys_exposed: false,
  };
}

function normalizeAnswer(value, rules = {}) {
  if (typeof value !== "string") return null;
  let normalized = value;
  if (rules.trim !== false) normalized = normalized.trim();
  if (rules.collapse_whitespace !== false) normalized = normalized.replace(/\\s+/g, " ");
  if (rules.case_sensitive !== true) normalized = normalized.toLocaleLowerCase("en-US");
  if (rules.ignore_terminal_punctuation === true) normalized = normalized.replace(/[.!?]+$/g, "");
  return normalized;
}

export function scoreObjectiveResponse({ item, response }) {
  if (!item || !response) throw new TypeError("item and response are required");
  if (response.technical_failure === true) {
    return { status: "unscorable", counts_as_incorrect: false, reason: "technical-failure", earned_points: null, possible_points: null };
  }
  if (item.key_valid !== true || !Number.isFinite(item.points) || item.points <= 0) {
    return { status: "unscorable", counts_as_incorrect: false, reason: "invalid-answer-key-or-points", earned_points: null, possible_points: null };
  }
  let correct = false;
  if (item.task_type === "single-choice") {
    correct = Number.isInteger(item.answer_index) && response.answer_index === item.answer_index;
  } else if (item.task_type === "true-false") {
    correct = typeof item.answer === "boolean" && response.answer === item.answer;
  } else if (item.task_type === "short-answer") {
    if (!Array.isArray(item.accepted_answers) || !item.accepted_answers.length) {
      return { status: "unscorable", counts_as_incorrect: false, reason: "accepted-answer-set-missing", earned_points: null, possible_points: null };
    }
    const actual = normalizeAnswer(response.answer, item.normalization ?? {});
    correct = actual !== null && item.accepted_answers.some((answer) => normalizeAnswer(answer, item.normalization ?? {}) === actual);
  } else {
    return { status: "unscorable", counts_as_incorrect: false, reason: "production-requires-rubric-scorer", earned_points: null, possible_points: null };
  }
  const earned = correct ? item.points : 0;
  return { status: "scored", earned_points: earned, possible_points: item.points, score_percent: 100 * earned / item.points, correct };
}

export function evaluateProductionScore({ rubric_valid, dimension_scores, confidence, human_review = false }) {
  if (rubric_valid !== true || !dimension_scores || typeof dimension_scores !== "object") {
    return { status: "unscorable", reason: "valid-rubric-and-dimension-scores-required" };
  }
  const values = Object.values(dimension_scores);
  if (!values.length || values.some((score) => !Number.isFinite(score) || score < 0 || score > 4)) {
    return { status: "unscorable", reason: "invalid-rubric-score-range" };
  }
  if (confidence !== "high" || human_review) {
    return { status: "needs-human-review", dimension_scores: { ...dimension_scores }, confidence };
  }
  return { status: "scored", dimension_scores: { ...dimension_scores }, confidence };
}

export function aggregateAssessmentScores({ dimension_scores, dimension_to_skill, required_skills = CORE_SKILLS, overall_threshold = 80, minimum_core_skill = 65 }) {
  if (!dimension_scores || !dimension_to_skill || !Array.isArray(required_skills)
    || !Number.isFinite(overall_threshold) || !Number.isFinite(minimum_core_skill)) {
    throw new TypeError("invalid aggregation input");
  }
  const skillTotals = {};
  for (const [dimension, record] of Object.entries(dimension_scores)) {
    if (!record || !Number.isFinite(record.score) || !Number.isFinite(record.weight) || record.weight <= 0) continue;
    const skill = dimension_to_skill[dimension];
    if (!skill) continue;
    skillTotals[skill] ??= { earned: 0, weight: 0 };
    skillTotals[skill].earned += record.score * record.weight;
    skillTotals[skill].weight += record.weight;
  }
  const missing = required_skills.filter((skill) => !skillTotals[skill] || skillTotals[skill].weight === 0);
  if (missing.length) return { status: "incomplete", passed: false, missing_skills: missing, skills: {} };
  const skills = Object.fromEntries(Object.entries(skillTotals).map(([skill, total]) => [skill, total.earned / total.weight]));
  const overallWeight = Object.values(skillTotals).reduce((sum, total) => sum + total.weight, 0);
  const overall = Object.values(skillTotals).reduce((sum, total) => sum + total.earned, 0) / overallWeight;
  const failedCore = required_skills.filter((skill) => CORE_SKILLS.includes(skill) && skills[skill] < minimum_core_skill);
  const passed = overall >= overall_threshold && failedCore.length === 0;
  return {
    status: "scored",
    passed,
    overall_score: overall,
    skills,
    failed_core_skills: failedCore,
    reason: failedCore.length ? "core-skill-floor-failed" : overall < overall_threshold ? "overall-threshold-not-met" : null,
    mastery_effect: "none",
    official_cefr_certificate: false,
  };
}

export function resolveSubmissionIdempotency({ submission_id, processed_submissions = [] }) {
  requiredString(submission_id, "submission_id");
  if (!Array.isArray(processed_submissions)) throw new TypeError("processed_submissions must be an array");
  const prior = processed_submissions.find((entry) => entry?.submission_id === submission_id);
  return prior
    ? { action: "return-prior-result", create_second_score_event: false, prior_result: prior.result ?? null }
    : { action: "process-once", create_second_score_event: false, prior_result: null };
}
