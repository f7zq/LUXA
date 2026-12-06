# 42 — Live Events & Learning Sessions

**Status:** Specification draft. This is scheduling and session-state logic, not a promise of video-conferencing infrastructure.

## Event types
Scheduled group practice, hosted lesson, community challenge, office-hours session, and external event link. Distinguish an in-app live room from an external meeting link; only claim live audio/video when the underlying provider is integrated and tested.

## Lifecycle
draft → published → registration_open → full/waitlist → scheduled → live → completed/cancelled. Server time controls transitions. Host changes, capacity changes, and cancellations create versioned events and notifications.

## Registration
Authorize event visibility → validate eligibility and capacity → enforce one active registration per user → allocate seat transactionally → apply waitlist ordering → emit registration event. Repeated registration requests are idempotent. Waitlist promotion rechecks eligibility and sends an expiring offer.

## Session safety
Define host/moderator roles, participant controls, reporting, mute/remove, age and privacy rules, and attendance evidence. Do not expose participant lists or exact presence to unauthorized users. Attendance is not proof of language proficiency.

## Time zones
Store canonical UTC instants and IANA timezone for display. Handle daylight-saving gaps/overlaps explicitly. Reminders use current event version and are cancelled after event cancellation or user deregistration.

## Tests
Capacity race does not overbook; duplicate registration once; private event hidden; waitlist promotion expires; DST conversion stable; cancelled event reminders suppressed; external link access policy enforced; attendance not used as CEFR evidence.

## Dependencies
Identity, community, notifications, realtime/messaging, moderation, calendar/timezone utilities, event contracts.
