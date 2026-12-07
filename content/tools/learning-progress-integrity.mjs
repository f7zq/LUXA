#!/usr/bin/env node
/**
 * Pure, deterministic validator for a caller-supplied learning event batch.
 * This is a reference contract, not the site's runtime event adapter.
 * No clock, database, network, filesystem, learner identity, or mutation.
 */
const EVENT_TYPES = new Set([
  "activity_started",
  "activity_completed",
  "assessment_submitted",
  "review_completed",
]);
const FUTURE_SKEW_MS = 5 * 60 * 1000;

function utcTimestamp(value, label) {
  if (typeof value !== "string"
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value)) {
    throw new TypeError(`${label} must be an ISO-8601 UTC timestamp ending in Z`);
  }
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 19) !== value.slice(0, 19)) {
    throw new TypeError(`${label} is not a valid UTC timestamp`);
  }
  return ms;
}

function stablePayload(event) {
  return JSON.stringify({
    event_id: event.event_id,
    event_type: event.event_type,
    target_id: event.target_id,
    target_version: event.target_version,
    occurred_at: event.occurred_at,
    sequence: event.sequence,
    passed: event.passed ?? null,
  });
}

function validateTargets(targets) {
  if (!Array.isArray(targets) || targets.length === 0) {
    throw new TypeError("canonical_targets must be a non-empty array");
  }
  const map = new Map();
  for (const target of targets) {
    if (!target || typeof target.target_id !== "string" || !target.target_id.trim()
      || typeof target.version !== "string" || !target.version.trim()
      || !Number.isInteger(target.path_order) || target.path_order < 1
      || !Array.isArray(target.prerequisites ?? [])
      || (target.prerequisites ?? []).some((id) => typeof id !== "string" || !id.trim())) {
      throw new TypeError("each canonical target needs target_id, version, positive path_order, and prerequisite IDs");
    }
    if (map.has(target.target_id)) throw new TypeError(`duplicate canonical target: ${target.target_id}`);
    map.set(target.target_id, target);
  }
  for (const target of map.values()) {
    for (const prerequisite of target.prerequisites ?? []) {
      if (!map.has(prerequisite)) throw new TypeError(`unknown prerequisite ${prerequisite} for ${target.target_id}`);
      if (map.get(prerequisite).path_order >= target.path_order) {
        throw new TypeError(`prerequisite ${prerequisite} must precede ${target.target_id}`);
      }
    }
  }
  return map;
}

function validateEventShape(event) {
  return event
    && typeof event.event_id === "string" && event.event_id.trim()
    && EVENT_TYPES.has(event.event_type)
    && typeof event.target_id === "string" && event.target_id.trim()
    && typeof event.target_version === "string" && event.target_version.trim()
    && Number.isInteger(event.sequence) && event.sequence > 0
    && typeof event.occurred_at === "string";
}

/**
 * @param {object} input
 * @param {string} input.now_utc Trusted server timestamp supplied by caller.
 * @param {Array<object>} input.canonical_targets Versioned path records, earliest first.
 * @param {Array<object>} input.events Event batch in any order.
 * @param {Array<string>} [input.previously_completed_target_versions] Trusted completed keys "target_id@version".
 */
export function validateLearningProgressBatch(input) {
  if (!input || typeof input !== "object") throw new TypeError("input is required");
  const now = utcTimestamp(input.now_utc, "now_utc");
  if (!Array.isArray(input.events)) throw new TypeError("events must be an array");
  const targets = validateTargets(input.canonical_targets);
  const previouslyCompleted = input.previously_completed_target_versions ?? [];
  if (!Array.isArray(previouslyCompleted)
    || previouslyCompleted.some((key) => typeof key !== "string" || !key.includes("@"))) {
    throw new TypeError("previously_completed_target_versions must be an array of target@version keys");
  }

  const completed = new Set(previouslyCompleted);
  const seenIds = new Map();
  const seenCompletions = new Set();
  const accepted = [];
  const quarantined = [];
  const ignoredReplays = [];
  const started = new Set();
  const validEvents = [];

  for (const event of input.events) {
    if (!validateEventShape(event)) {
      quarantined.push({ event_id: event?.event_id ?? null, reason: "invalid-event-envelope" });
      continue;
    }
    const fingerprint = stablePayload(event);
    if (seenIds.has(event.event_id)) {
      if (seenIds.get(event.event_id) === fingerprint) {
        ignoredReplays.push({ event_id: event.event_id, reason: "idempotent-replay" });
      } else {
        quarantined.push({ event_id: event.event_id, reason: "event-id-payload-conflict" });
      }
      continue;
    }
    seenIds.set(event.event_id, fingerprint);
    const target = targets.get(event.target_id);
    if (!target) {
      quarantined.push({ event_id: event.event_id, reason: "unknown-target" });
      continue;
    }
    if (target.version !== event.target_version) {
      quarantined.push({ event_id: event.event_id, reason: "target-version-mismatch" });
      continue;
    }
    const occurred = utcTimestamp(event.occurred_at, `events[${event.event_id}].occurred_at`);
    if (occurred > now + FUTURE_SKEW_MS) {
      quarantined.push({ event_id: event.event_id, reason: "future-event" });
      continue;
    }
    validEvents.push({ ...event, _occurred_ms: occurred, _target: target });
  }

  validEvents.sort((a, b) => a.sequence - b.sequence
    || a._occurred_ms - b._occurred_ms
    || a.event_id.localeCompare(b.event_id));

  let lastSequence = 0;
  let lastOccurred = Number.NEGATIVE_INFINITY;
  for (const event of validEvents) {
    const { _occurred_ms: occurred, _target: target } = event;
    if (event.sequence <= lastSequence) {
      quarantined.push({ event_id: event.event_id, reason: "non-increasing-sequence" });
      continue;
    }
    if (occurred < lastOccurred) {
      quarantined.push({ event_id: event.event_id, reason: "event-time-regression" });
      continue;
    }
    const key = `${event.target_id}@${event.target_version}`;
    if (event.event_type === "activity_started") {
      started.add(key);
      accepted.push({ event_id: event.event_id, event_type: event.event_type, target_id: event.target_id, target_version: event.target_version, sequence: event.sequence, progress_effect: "started-only" });
      lastSequence = event.sequence;
      lastOccurred = occurred;
      continue;
    }
    if (event.event_type === "assessment_submitted" && event.passed !== true) {
      accepted.push({ event_id: event.event_id, event_type: event.event_type, target_id: event.target_id, target_version: event.target_version, sequence: event.sequence, progress_effect: "attempt-recorded-not-completed" });
      lastSequence = event.sequence;
      lastOccurred = occurred;
      continue;
    }
    if (!["activity_completed", "review_completed", "assessment_submitted"].includes(event.event_type)) {
      quarantined.push({ event_id: event.event_id, reason: "unsupported-progress-event" });
      continue;
    }
    if (event.event_type === "assessment_submitted" && event.passed !== true) {
      quarantined.push({ event_id: event.event_id, reason: "assessment-not-passed" });
      continue;
    }
    const missing = (target.prerequisites ?? []).filter((id) => {
      const prerequisite = targets.get(id);
      return !completed.has(`${id}@${prerequisite.version}`);
    });
    if (missing.length) {
      quarantined.push({ event_id: event.event_id, reason: "prerequisites-incomplete", missing_prerequisites: missing });
      continue;
    }
    const earlierIncomplete = [...targets.values()]
      .filter((candidate) => candidate.path_order < target.path_order)
      .filter((candidate) => !completed.has(`${candidate.target_id}@${candidate.version}`))
      .sort((a, b) => a.path_order - b.path_order);
    if (earlierIncomplete.length) {
      quarantined.push({
        event_id: event.event_id,
        reason: "canonical-path-order-not-satisfied",
        earliest_required_target: earlierIncomplete[0].target_id,
      });
      continue;
    }
    if (completed.has(key) || seenCompletions.has(key)) {
      quarantined.push({ event_id: event.event_id, reason: "duplicate-target-completion" });
      continue;
    }
    completed.add(key);
    seenCompletions.add(key);
    accepted.push({
      event_id: event.event_id,
      event_type: event.event_type,
      target_id: event.target_id,
      target_version: event.target_version,
      sequence: event.sequence,
      progress_effect: "completed",
      mastery_effect: "none",
    });
    lastSequence = event.sequence;
    lastOccurred = occurred;
  }

  const completionKeys = [...completed].sort();
  return {
    accepted_events: accepted,
    ignored_replays: ignoredReplays,
    quarantined_events: quarantined,
    progress_projection: {
      completed_target_versions: completionKeys,
      started_target_versions: [...started].sort(),
      completed_count: completionKeys.length,
      completion_is_not_mastery: true,
    },
    summary: {
      received: input.events.length,
      accepted: accepted.length,
      ignored_replays: ignoredReplays.length,
      quarantined: quarantined.length,
    },
    invariants: {
      no_learner_data_written: true,
      no_mastery_inferred: true,
      canonical_order_enforced: true,
      duplicate_event_replays_are_idempotent: true,
      rejected_events_remain_auditable: true,
    },
  };
}
