# Algorithm 32 — Learning Search and Discovery

**Status:** Specification draft · **Version:** 1.0 · **Scope:** Independent educational-engine contract  
**Depends on:** 01 Learning Path, 13 Content Quality Gate, 18 Accessibility, 24 Feed Ranking, 25 Personalized Recommendations, 29 UGC, 30 Moderation

## 1. Purpose
Help learners find words, lessons, stories, games, clubs and discussions with predictable, safe, level-aware search. Search must preserve exact lookup while supporting multilingual discovery.

## 2. Inputs
Query text; selected language; content domains; current learning stage (optional); filters; pagination cursor; visibility permissions; moderation state; index version; explicit safe-search setting.

## 3. Query processing
1. Normalize Unicode, whitespace and punctuation without destroying the original query.
2. Detect script/language conservatively; support Arabic and English mixed queries.
3. Apply spelling suggestions separately from exact results.
4. Expand synonyms and inflections only where the language resource supports them.
5. Preserve phrase and exact-ID search as high-priority modes.
6. Never translate a query silently or replace the user's intended script.

## 4. Candidate retrieval and ranking
Retrieve from authorized indexes only. Rank exact match, phrase match, title/definition match, declared tags, stage compatibility, quality and freshness. Apply safety/visibility filters before returning results. Stage compatibility is a soft boost, not a hard exclusion unless prerequisites are mandatory. Do not expose hidden or private content through snippets or autocomplete.

## 5. Learning-aware behavior
For a word lookup, prioritize the exact lexical sense and distinguish homographs. For activities, show prerequisite and skill labels. For stories, show level and language. For social content, apply the same privacy and moderation gates as the feed. A search result is not an endorsement or proof of educational quality.

## 6. Suggestions and autocomplete
Use a short debounce, minimum query length by script, bounded result count and rate limits. Do not log raw sensitive queries indefinitely. Do not suggest accounts based on private learning weaknesses. Provide a clear “search exact phrase” route.

## 7. Output
Results with entity_id, type, title, safe snippet, language, level/skill metadata where public, reason_code, highlight ranges, cursor and index_version. Never return private notes, private messages or hidden moderation details.

## 8. Failure and fallback
If the search index is unavailable, provide exact lookup against an approved fallback source or a clear retry state. Do not return stale private results. Keep pagination stable within an index version.

## 9. Metrics
Successful exact lookup, useful result selection, zero-result recovery, query latency, unsafe-result leakage, typo-correction acceptance and language parity.

## 10. Acceptance tests
- Private and blocked content never appears in results or autocomplete.
- Exact phrase results outrank fuzzy suggestions.
- Arabic/English mixed queries preserve the original text.
- Hidden moderation state is not leaked in snippets.
- Pagination is stable for a fixed index version.
- Search failure does not expose stale unauthorized cache entries.
