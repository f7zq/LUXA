# 32 — Search & Content Retrieval

**Status:** Specification draft.

## Search domains
Separate indexes and authorization rules for public posts, people, communities, learning content, official lessons, stories, and help/documentation. Private messages are excluded from global search unless a separately approved conversation-local search is implemented with strict membership checks.

## Query lifecycle
Normalize input → apply locale/language analyzer → authenticate and resolve scope → retrieve bounded candidates → enforce visibility and moderation → rank → highlight safe excerpts → return cursor. Search results are re-authorized at read time; index visibility is not authoritative.

## Query handling
Support exact phrase, prefix, typo tolerance, filters, and synonyms where appropriate. Preserve original query only as needed for display; avoid logging raw sensitive queries. Apply length limits, rate limits, safe parsing, and query timeouts. Escape highlighting markup; never render raw indexed HTML.

## Ranking
Use lexical relevance, phrase match, freshness where relevant, approved quality, and declared learning relevance. Keep official learning content distinguishable from community submissions. Exact official curriculum matches should not be outranked by popularity by default. Ranking model/version and reason codes are observable.

## Privacy and authorization
Apply viewer-specific filters for private profiles, private communities, hidden posts, blocked/muted accounts, and moderation state. Do not reveal whether a private object exists through counts, snippets, autocomplete, or timing. Never index private message content in public indexes. Remove/tombstone deleted or restricted objects promptly and re-check before serving stale hits.

## Suggestions and autocomplete
Use only approved public terms and entities. Do not expose private names, email addresses, phone numbers, private group names, or sensitive query history. Disable personalization when user opts out. Apply privacy safeguards to trending queries.

## Indexing and consistency
Use an outbox/change stream with versioned documents. Deletes and privacy changes propagate with priority. Store source object ID, revision, visibility version, index version, and indexed timestamp. If index is unavailable, return a safe degraded response or bounded database fallback that still enforces authorization.

## Tests
Private post absent from search/counts; blocked author absent; private community hidden; deleted item removed; stale index hit rechecked and denied; official content labels preserved; malicious query cannot cause injection; cursor scoped to viewer/filter; message content never globally indexed; index outage fallback remains authorized.

## Dependencies
Feed/UGC, identity, community visibility, moderation, content revisions, event contracts, indexing worker, observability.
