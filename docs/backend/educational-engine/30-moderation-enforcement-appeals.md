# 30 — Moderation, Enforcement & Appeals

**Status:** Specification draft.

## Scope
Reports and proactive detection for harassment, bullying, threats, hate, impersonation, scams, spam, malicious links, doxxing, sexual exploitation, child safety, cheating, community abuse, copyright, and dangerous educational misinformation.

## Intake
Accept reports against posts, comments, profiles, messages, communities, games, and user-generated learning items. Require category and target; allow optional context/evidence. Rate-limit report abuse. Preserve evidence access under strict reviewer authorization.

## Triage and severity
Use severity bands (low, medium, high, critical) with documented criteria, urgency, and response targets set by the safety team. Automated classifiers may prioritize queues or identify likely spam; they do not independently impose high-impact sanctions. Credible imminent danger follows a separately approved safety protocol.

## Review and action
Reviewer sees only necessary evidence and policy guidance. Possible actions: no violation, educational warning, content label, distribution limit, content removal, temporary feature restriction, temporary suspension, permanent suspension, or referral to specialized safety process. Actions are proportionate, reason-coded, and auditable.

## Appeals
Provide notice with rule category and action duration where safe. Allow appeal within a published window. Appeal reviewer must not be the original decision-maker for consequential cases. Preserve original evidence and decision snapshot; record appeal outcome and rationale. Do not reveal reporter identity.

## Roles and access
Separate community moderators, content reviewers, safety reviewers, senior reviewers, appeal reviewers, and platform administrators. Apply least privilege, time-bounded evidence access, reviewer audit logs, and conflict-of-interest controls.

## AI use
AI can classify, summarize, and prioritize. Human review is required for severe enforcement, child-safety escalation, account termination, and contested copyright decisions. AI confidence is not proof. Retain model/version and reviewer override reason, not hidden chain-of-thought.

## Tests
Reporter identity hidden; unauthorized moderator cannot open private messages; critical report prioritized; false report abuse rate-limited; appeal routed to independent reviewer; action reason recorded; suspended account cannot evade restrictions; removed content not delivered by cached feed; audit log immutable to ordinary moderators.

## Dependencies
Identity/roles, feed, messaging, UGC, community, event contracts, evidence storage, notification, legal/safety policy.
