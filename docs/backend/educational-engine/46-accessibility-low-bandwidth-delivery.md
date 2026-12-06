# 46 — Accessibility & Low-Bandwidth Delivery

**Status:** Specification draft; client rendering remains frontend-owned.

## User capability profile
Resolve explicit accessibility preferences (captions, reduced motion, keyboard navigation support, text scaling, audio alternatives) and transient delivery constraints (data saver, low bandwidth). Do not infer disability or store network observations as a permanent user trait.

## Content alternatives
Every required audio/video learning activity must declare whether transcript, captions, slower playback, text equivalent, or alternative task exists. Alternative tasks must preserve the learning objective and record the modality used. Decorative motion must not carry essential information.

## Delivery policy
Prefer compressed/appropriately sized media, defer nonessential assets, paginate large feeds, and use bounded retries. On low bandwidth, prioritize required lesson assets over autoplay/social previews. Do not silently downgrade an assessment in a way that changes its validity.

## Reduced motion and Mouth Coach
Provide static articulatory diagrams or stepwise frames when animation is disabled or unsupported. Ensure the learner can pause/replay and access textual phoneme guidance. Animation must not be the only way to understand a pronunciation distinction.

## Offline and cache
Cache only content explicitly marked cacheable and safe for the user's account. Private messages and sensitive records require protected storage and expiry. Queue user writes with idempotency keys and show pending status; never claim server completion before acknowledgment.

## Tests
Reduced motion removes nonessential animation; captions available for required video; data saver prevents autoplay; low bandwidth does not drop required content silently; offline retry creates one completion; private cache isolated; keyboard and screen-reader labels verified by frontend tests.

## Dependencies
Frontend accessibility implementation, media pipeline, learning content schema, preferences, offline sync, observability.
