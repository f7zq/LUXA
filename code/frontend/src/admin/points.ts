// The points panel's own rules: what a gift may look like before the server is asked.
// The server is still the only authority (026_points_gift.sql); these checks only stop an obviously bad form.
export type PointsState = {
  id: string; username: string | null; name: string | null;
  xp: number; level: number; streak: number; badges: string[];
};
export type PointsResult = { given?: number; taken?: number; xp: number; level: number };
export type BadgeResult = { code: string; given?: boolean; revoked?: boolean; badges: string[] };

/** Every badge the site mints by itself, so the panel never has to invent a code. */
export const BADGES = [
  'first_lesson', 'lessons_10', 'lessons_50', 'unit_1', 'unit_10', 'words_20',
  'streak_3', 'streak_7', 'streak_30', 'xp_500', 'xp_5000',
] as const;

export const MAX_GIFT = 1000;
export const MAX_REASON = 200;

/** Returns the string key to show, or null when the form is fine. */
export function checkGift(amount: string, reason: string): string | null {
  const n = Number(amount);
  if (!Number.isInteger(n) || n < 1 || n > MAX_GIFT) return 'ptBadAmount';
  const r = reason.trim();
  if (r.length < 2 || r.length > MAX_REASON) return 'ptBadReason';
  return null;
}

/** The six event kinds and the three metrics the server accepts (033_events.sql). */
export const EVENT_KINDS = ['double_xp', 'challenge', 'marathon', 'season', 'race', 'mission'] as const;
export const EVENT_METRICS = ['xp', 'lessons', 'units'] as const;
export type EventDraft = { kind: string; title: string; body: string; metric: string; goal: string; reward: string; multiplier: string; starts: string; ends: string };

/** Returns the string key to show, or null when the form is fine. The server checks all of it again. */
export function checkEvent(d: EventDraft): string | null {
  if (d.title.trim().length < 2) return 'evBadTitle';
  const s = new Date(d.starts).getTime(), e = new Date(d.ends).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return 'evBadWindow';
  const g = Number(d.goal);
  if (!Number.isInteger(g) || g < 0 || g > 1000000) return 'evBadGoal';
  if (['challenge', 'marathon', 'mission'].includes(d.kind) && g < 1) return 'evBadGoal';
  const r = Number(d.reward);
  if (!Number.isInteger(r) || r < 0 || r > MAX_GIFT) return 'evBadReward';
  const m = Number(d.multiplier);
  if (!Number.isInteger(m) || m < 2 || m > 5) return 'evBadMult';
  return null;
}
