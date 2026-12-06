# 39 — Short Video & Reels Delivery

**Status:** Specification draft. Playback UX is frontend-owned; this document specifies backend selection and delivery contracts.

## Asset states
reserved, uploaded, scanning, transcoding, ready, rejected, failed, deleted. Only ready assets are eligible for public distribution. Store source checksum, duration, dimensions, codec, generated renditions, captions/subtitles, poster, rights metadata, and processing version.

## Feed candidate rules
Use the feed eligibility gates before ranking. Exclude unfinished, restricted, rights-disputed, age-ineligible, or moderation-pending media. Do not let autoplay create an impression until the documented visibility threshold is met. Provide user controls for autoplay and reduced data use.

## Rendition selection
Select a rendition from supported codecs, viewport class, network quality signal, and user data preference. Network quality is transient and should not become a persistent behavioral profile. Use adaptive bitrate only when the media pipeline supports it; otherwise return a compatible fixed rendition.

## Safety and captions
Run policy checks on audio/video and creator-provided captions. Automated transcription is a review aid, not a definitive transcript. Preserve creator corrections and language labels. Provide captions or an accessible alternative for supported media.

## Delivery and caching
Use signed/authorized manifests or edge authorization. Cache public immutable renditions by content version; private or restricted media must not be shared across authorization scopes. Revocation/deletion must invalidate manifests and block new access.

## Tests
Pending media never plays publicly; unsupported codec gets fallback; private media not cache-leaked; deleted asset URL denied after revocation; caption track matches version; autoplay-off respected; impression threshold respected; rights dispute suspends distribution.

## Dependencies
Media ingestion, post lifecycle, moderation, feed ranking, privacy, CDN/edge authorization, observability.
