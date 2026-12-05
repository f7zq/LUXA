# LUXA — User Space UX Audit & Navigation Update
Date: 2026-12-05

## Scope
Reviewed the source for the authenticated user-space destinations: Home/feed, Lessons, Practice, Points, Community Hub, Games, Chat, Account, and Notifications, plus the shared desktop/mobile navigation and theme tokens.

The preview URL could not be loaded from this environment because DNS/network resolution was unavailable. Therefore this is a source-code and structure audit, not a live browser/visual acceptance test.

## Changes applied to the working source

1. **Navigation hierarchy**
   - Desktop sidebar is now grouped into Start Learning, Connect & Explore, and Your Space.
   - Notifications are included in the central route registry instead of being a separately hard-coded sidebar link.
   - Community remains the Community Hub route; the signed-in Home remains the central feed, avoiding two menu entries opening the same page.
   - Mobile navigation now shows five high-use destinations plus a More menu. The More menu contains Practice, Points, Account, and Notifications, so none of the nine main destinations are hidden or unreachable on mobile.
   - Removed duplicated Chat and Notifications shortcuts from the top header; these destinations remain available through the main navigation.

2. **Brand palette**
   - Updated the default dark theme from blue/teal to near-black with gold accents, consistent with the agreed LUXA identity.
   - Updated the light theme to warm neutral surfaces with restrained gold accents.
   - Updated the primary button, logo mark, and landing illustration accents to gold.

3. **Points page order**
   - The level/XP/progress card now leads the page.
   - Rewards, badges, medals, invitations, and leaderboard follow the progress summary.
   - Events and teams links moved to a secondary discovery section at the bottom instead of appearing before the member's own progress.

4. **Account page structure**
   - Appearance and sessions are grouped together.
   - Security and personal-data controls are grouped together.
   - Staff administration entry remains distinct and sign-out is visually separated.

## Page-by-page audit findings and recommended next design pass

### 1. Home / Feed
- Signed-in Home already opens the central social feed; guest Home is the public landing page.
- Feed includes all/following filters, composer, polls, comments, reactions, reposts, and moderation actions.
- The composer currently describes text posts and polls; image upload is not implemented in this version.
- Recommendation: keep Feed as the signed-in home, make the composer a clearer first card, and keep discovery links secondary.

### 2. Lessons
- Roadmap currently displays level chips, daily goal/streak, review reminder, continuation action, and a long list of units.
- Unit cards are still presented as a broad catalogue. This conflicts with the agreed 90-day day-by-day progression if every future unit remains directly reachable.
- The 90-day unlock schedule, Egypt-time midnight gate, 80% pass threshold, late-completion rule, and server-side anti-bypass enforcement are **not implemented yet**.
- Recommendation: replace the broad unit catalogue as the primary view with a single Today card, 90-day timeline, locked future days, completed-day review access, and phase progress. Backend authorization must enforce the locks.

### 3. Practice
- Practice currently stacks weakest words, drills, squad activity, weakest skill, review, flashcards, speed practice, questions, level test, and mistakes as one long vertical list.
- Recommendation: split into clear groups/tabs: Smart Review, Quick Practice, Skill Challenges, and Progress & Mistakes. Keep the recommended next action at the top.

### 4. Points
- The page contains level/XP, daily and weekly totals, streak, treasure, badges, medals, invitation rewards, and leaderboard.
- Original order put Events and Teams above the learner's own progress; this was corrected in the working source.
- Recommendation: later add a compact summary hero and a separate Rewards section, without duplicating data already shown on the level card.

### 5. Community
- Home is already the central feed; Community Hub is a separate dashboard containing question of the day, discussion, clubs, suggestions, stories, and member of the month.
- The Hub is currently a long single page with many independent blocks.
- Recommendation: give the Hub an internal section navigation or tabs: Daily Question, Discussions, Clubs, Ideas, Stories. Keep the live discussion and daily question at the top.

### 6. Games
- Games currently combines individual game catalogue, league summary, leaderboards/tables, group-game room creation, and active lobby controls in one page.
- Five group-game choices currently share the existing room/lobby system; they are not five independent real-time game engines.
- Recommendation: split into tabs: Solo Games, Group Games, Leagues, and My Rooms. Put the selected game's level, estimated duration, and rules on its card.
- Premium/free availability must remain server-enforced and configurable by the owner; paid services are excluded under the current no-cost rule.

### 7. Chat
- Chat has Public, Announcements, and Private tabs and a private-room request/accept flow.
- Recommendation: keep the three tabs, improve the room list hierarchy and unread states, and add an explicit empty state with a safe next action.
- The proposed four-person voice room is not implemented. Do not expose it as available until a genuinely free and technically viable voice solution is tested.

### 8. Account
- The page shows identity, membership tier, optional kids mode, profile link, staff admin link, settings, and sign-out.
- The working source now groups Appearance/Sessions and Security/Data, with sign-out separated.
- Recommendation: add a small account summary and clear labels for plan, privacy, and active sessions, while keeping security actions prominent.

### 9. Notifications
- Notification feed, mark-all-read, reminder time, quiet hours, grouping, and mute-by-type are currently on one long page.
- Recommendation: split into Activity and Preferences, or put Preferences in a collapsed settings panel. Keep unread count and mark-all-read at the top.

## Verification status

Passed:
- Architecture check: 73 unique routes.
- Translation check: Arabic and English dictionaries consistent; literal translation keys resolve.
- TypeScript/TSX syntax transpilation: 159 files, zero syntax diagnostics.
- CSS parsing: 6 files, zero parse errors.

Not verified:
- Full TypeScript typecheck/build: blocked because dependencies/type packages are not installed (`@types/node` and `vite/client` unavailable).
- ESLint: not installed.
- Browser screenshots, responsive interaction, keyboard navigation, and visual regression: not run; preview DNS could not resolve.
- No live deployment or changes to Cloudflare/Supabase were made.

## Recommended implementation order
1. Finish the 90-day learning gate and server-side access rules before redesigning the roadmap around it.
2. Split Practice, Community Hub, Games, and Notifications into purposeful sections/tabs.
3. Run the full dependency install, build, lint, and tests.
4. Perform browser QA at mobile/tablet/desktop sizes and fix RTL/LTR, keyboard, focus, and overflow issues.
