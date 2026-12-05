# LUXA — Social-first foundation update

Date: 2026-12-05

## Product direction
LUXA is a social and entertainment network with English learning woven into the experience. The signed-in home remains the community feed. Learning is a destination inside the product, not the product's top-level identity.

## Changes in this pass
- Reordered the shared navigation model so Home, Community, Games and Chat lead the signed-in experience; Learning and Training are grouped under Discover & Learn.
- Because desktop navigation, mobile tabs and the site map are driven by the same NAV list, the social-first order is shared rather than separately hard-coded.
- Replaced the signed-in right-rail's prominent learning-path card with a community-first entry point linking to the real Community Hub and Chat routes.
- Updated the public landing page's Arabic copy to Modern Standard Arabic and repositioned its message around community, interaction and discovery.
- Added focused styling for the social-first community card.

## Preserved
- Existing routes, APIs, content, learning engine, games, chat and community functionality.
- Existing PR #1 feed race/pagination fixes and notification shortcut; this work is based on that PR branch.
- No database migrations, Supabase settings, production data or secrets were changed.

## Verification status
- Source changes were committed to a feature branch.
- Full TypeScript type-check, ESLint, Vite production build, browser visual QA, mobile QA and staging multi-account tests have not been run in this environment.
- Do not treat this update as a production-ready release until those checks pass.
