/* One list drives the tab bar, desktop nav and the site map. A page appears only when it is built (built: true). */
export type NavGroup = 'start' | 'connect' | 'personal';
export type NavItem = { k: string; to: string; icon: string; built: boolean; group: NavGroup };
export const NAV: NavItem[] = [
  { k: 'home', to: '/', icon: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z', built: true, group: 'start' },
  { k: 'learn', to: '/learn', icon: 'M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h13', built: true, group: 'start' },
  { k: 'train', to: '/learn/train', icon: 'M12 3v3m0 12v3M5.6 5.6l2.2 2.2m8.4 8.4 2.2 2.2M3 12h3m12 0h3M5.6 18.4l2.2-2.2m8.4-8.4 2.2-2.2', built: true, group: 'start' },
  { k: 'points', to: '/points', icon: 'M12 2l3 7 7 .6-5.3 4.6 1.6 7.1L12 17.8 5.7 21.3l1.6-7.1L2 9.6 9 9z', built: true, group: 'personal' },
  { k: 'community', to: '/community/hub', icon: 'M17 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 20v-2a4 4 0 0 0-3-3.9M15 2.1a4 4 0 0 1 0 7.8', built: true, group: 'connect' },
  { k: 'games', to: '/games', icon: 'M6 12h4m-2-2v4m6-1h.01M18 13h.01M7.5 5h9A4.5 4.5 0 0 1 21 9.5v5A4.5 4.5 0 0 1 16.5 19h-9A4.5 4.5 0 0 1 3 14.5v-5A4.5 4.5 0 0 1 7.5 5z', built: true, group: 'connect' },
  { k: 'chat', to: '/chat', icon: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z', built: true, group: 'connect' },
  { k: 'account', to: '/account', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0z', built: true, group: 'personal' },
  { k: 'notifTitle', to: '/notifications', icon: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0', built: true, group: 'personal' },
];
export const NAV_GROUPS: { id: NavGroup; ar: string; en: string }[] = [
  { id: 'start', ar: 'ابدأ وتعلّم', en: 'Start learning' },
  { id: 'connect', ar: 'تواصل واكتشف', en: 'Connect & explore' },
  { id: 'personal', ar: 'مساحتك', en: 'Your space' },
];
// The site map shows more than the tab bar: the group of every built page, the way mock-22 draws it. Both lists hold
// real routes only, so the map never offers a page that would 404.
export const PLAY = [
  { k: 'games', to: '/games' },
  { k: 'hubTitle', to: '/community/hub' },
  { k: 'onTitle', to: '/community/online' },
  { k: 'teamsTitle', to: '/teams' },
  { k: 'points', to: '/points' },
];
export const MINE = [
  { k: 'account', to: '/account' },
  { k: 'lookTitle', to: '/account/style' },
  { k: 'dataTitle', to: '/account/data' },
  { k: 'sessionsTitle', to: '/account/sessions' },
  { k: 'certTitle', to: '/certificates' },
];
export const INFO = [
  { k: 'pricing', to: '/pricing' },
  { k: 'contact', to: '/contact' },
  { k: 'sitemap', to: '/sitemap' },
  { k: 'privacy', to: '/privacy' },
  { k: 'terms', to: '/terms' },
];
export const BUILT = NAV.filter((n) => n.built);
