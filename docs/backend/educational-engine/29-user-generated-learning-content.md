# 29 — User-Generated Learning Content

**Status:** Specification draft.

## Content classes
Official curriculum; reviewed community learning content; unreviewed community drafts; user posts that discuss learning but are not curriculum. These classes remain distinguishable in APIs and UI. Likes and votes never promote a record to Official.

## Submission lifecycle
draft → submitted → automated_validation → community_published (where policy permits) → reported/flagged → under_review → approved/restricted/removed. Rejected, archived, deleted, and appeal-pending states are explicit. Official curriculum requires editorial approval independent of popularity.

## Validation
Validate schema, author permissions, language/locale, size, links, media, duplicate candidates, copyright declaration, attribution, and safety. Treat all user text/media as untrusted. Escape rendered text, sanitize allowed markup, block executable HTML/JS, scan uploads, and prevent SSRF through URL preview services.

## Educational quality
Community content may be labeled community-created and show quality/review state. Factual grammar or pronunciation claims require reviewer validation before being presented as authoritative. AI may suggest corrections but cannot be the sole final approver for official content or serious safety decisions.

## Rights and attribution
Require submitter confirmation of rights/permission. Store creator attribution, source/license, revision history, moderation state, and takedown history. Do not copy textbook passages, copyrighted stories, or commercial audio without permission. A report triggers review; it does not automatically prove infringement.

## Versioning and reuse
Use immutable content revisions. Learning attempts reference the exact revision shown. Editing a published item creates a new revision and may trigger re-review. If a revision is removed, retain only minimum audit metadata required by policy; do not silently rewrite past learner evidence.

## Tests
Unreviewed content never appears as Official; invalid media rejected; XSS payload rendered inert; copyright claim enters review; edit creates revision; moderation state gates discovery; AI suggestion cannot auto-approve; deleted content follows retention policy; author cannot edit another user's item.

## Dependencies
Feed, discovery, media pipeline, moderation, content schema, event contracts, editorial workflow.
