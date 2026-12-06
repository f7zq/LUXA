# 40 — Media Ingestion, Processing & Delivery

**Status:** Specification draft; provider-neutral.

## Upload protocol
Client requests an upload reservation for an authorized entity and media class. Server checks quota, type, size, purpose, account state, and rate limits, then issues a short-lived scoped upload capability. The object key is generated server-side; clients cannot choose arbitrary storage paths.

## Processing pipeline
reserved → uploaded → checksum_verified → quarantined → malware/content_scan → metadata_extract → transcode/thumbnail/transcript (as applicable) → ready or rejected. Each stage is retryable and idempotent with a processing job ID and version. Do not expose an asset until all required gates pass.

## Validation
Validate actual file signature/MIME, not filename alone. Enforce size, duration, dimensions, decompression limits, and allowed codecs. Strip risky metadata where appropriate. Scan archives and reject unsupported executable content. Protect URL fetchers against SSRF, redirects to private networks, and oversized responses.

## Ownership and attachment
An asset has one owner and explicit attachment authorization. Attaching media to a post/story/message checks both owner and target permissions. On failed parent creation, mark the upload for bounded cleanup; do not delete objects still referenced elsewhere.

## Delivery and deletion
Use private-by-default storage and short-lived read grants for restricted assets. Public immutable assets may use CDN caching only after policy approval. Deletion is a stateful workflow: revoke access, invalidate caches, delete renditions, reconcile orphan objects, and retain only policy-required evidence.

## Reliability
Use an outbox or job table, bounded retries, dead-letter review, and reconciliation between database metadata and object storage. Never claim processing success from a client callback alone.

## Tests
Forged object key denied; MIME spoof rejected; oversized file rejected; duplicate processing idempotent; private signed URL expires; orphan cleanup preserves referenced assets; deletion revokes access; SSRF target blocked; worker crash resumes safely.

## Dependencies
Identity, storage provider, moderation, posts/messages/stories, background workers, event contracts, observability.
