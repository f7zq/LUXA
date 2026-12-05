# LUXA frontend structure rules

This project has one application tree. Do not create a parallel copy of it to redesign a screen.

## Where each thing belongs

- `src/main.tsx`: the only React mount point and the only place that imports global stylesheets.
- `src/App.tsx`: the only router and the only route table. Add a route here; do not add another router inside a page.
- `src/components/Layout.tsx`: the one shared site frame (header, navigation rails, page outlet, robot dock, mobile tabs and global overlays).
- `src/pages/`, `src/feed/`, `src/learn/`, etc.: route content only. A route page must not recreate the global header, app shell, rails, global robot or tab bar.
- `src/tokens.css`: the only source for theme palettes, typography, spacing and shared design tokens.
- `src/components.css`: reusable component structure and baseline component rules.
- `src/rebrand.css`: page and component visual refinements only. Do not redefine theme palettes or global design tokens here.
- `src/motion.css` and `src/print.css`: motion and print behavior only.

## Safe page-change procedure

1. Find the existing route in `App.tsx` and identify its existing page component.
2. Search for every import and use of that component before editing it.
3. Edit the existing component in its current file. Do not create `PageNew`, `PageV2`, a second route, or a second shell as a shortcut.
4. If replacing an implementation, remove the old implementation in the same change after confirming it has no remaining imports or callers. Do not leave both implementations mounted or hide one with CSS.
5. Keep route components focused on route content. Shared header/navigation/robot elements stay in `Layout.tsx`.
6. Put theme values in `tokens.css`; use variables from page styles. Do not append a second palette to the end of another stylesheet.
7. Run `npm run check:architecture`, then `npm run lint`, then `npm run build`. Finally inspect the same route at desktop and mobile widths and test navigation to/from it.

## Automated guard

`npm run check:architecture` checks that there is one React root, one `BrowserRouter`, one shared shell, one `Routes` tree, no duplicate literal route paths, one global CSS entry point, and no second theme palette in `rebrand.css`.

This guard is intentionally conservative. A passing result is not proof that the page looks correct; browser-level visual and functional checks are still required.
