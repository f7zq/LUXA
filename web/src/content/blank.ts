/* Content-free pass: the site keeps its layout, navigation and copy, and carries no invented data.
   Screens read these arrays and show their real empty state. Structural navigation is kept. */
const KEEP = new Set([
  'nav.groups',
  'sitemap.groups',
  'nav.tabs',
  'side.discoverRows',
  'practice.tabs',
  'adminHub.modules',
  'adminHub.perms',
  'adminHub.langs',
]);

export const blankData = <T extends object>(root: T, prefix = ''): T => {
  for (const k of Object.keys(root)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (KEEP.has(path)) continue;
    const v = (root as unknown as Record<string, unknown>)[k];
    if (Array.isArray(v)) (root as unknown as Record<string, unknown>)[k] = [];
    else if (v && typeof v === 'object') blankData(v as object, path);
  }
  return root;
};

