// Pure helpers for a public profile: what the page may show, and the words it uses.
// The server decides the numbers and hides what the member hid; this file only shapes them.
export type ProfileRole = 'owner' | 'staff' | 'member';
export type Counters = { streak: number; words: number; lessons: number; answers: number; correct: number; certificates: number };
export type Profile = {
  found: boolean; username?: string; display_name?: string | null; avatar_key?: string | null; level?: string;
  role?: ProfileRole; official?: boolean; premium?: boolean; bio?: string; location_hidden?: boolean;
  country?: string | null; governorate?: string | null; joined_at?: string | null; counters?: Counters;
};

/** The badge a row carries, or an empty key when the member has no badge. */
export const roleKey = (r?: ProfileRole) => (r === 'owner' ? 'profileBadgeOwner' : r === 'staff' ? 'profileBadgeStaff' : '');

/** The server's username rule, used only to refuse an obviously bad address before the call. */
export const usernameOk = (u: string) => /^[a-z][a-z0-9_]{2,19}$/.test(u);

/** Right answers out of every answer, as a whole percentage. */
export const accuracy = (c?: Counters) => (c && c.answers > 0 ? Math.round((c.correct / c.answers) * 100) : 0);

/** The place line, or an empty string when the member hid it. */
export const place = (p: Profile) => [p.governorate, p.country].filter(Boolean).join(' · ');

/** A local date pinned left to right so its digits never reorder inside Arabic text. */
export const shortDate = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '');


/** The database returns a closed list; only known cover tokens are allowed into a CSS class. */
export const profileCoverClass = (cover?: string) =>
  ['dawn', 'night', 'sea', 'desert', 'gold'].includes(cover ?? '') ? `cover-${cover}` : 'cover-default';
