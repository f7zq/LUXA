// Points calls. XP is minted only by the server (triggers on the learning tables); these are reads plus the daily treasure.
import { pub, rpc } from '../auth/api';

export type Me = { xp: number; level: number; level_from: number; level_to: number; today: number; cap: number; streak: number; week: number; badges: string[]; treasure_open: boolean; boost: boolean };
export type Row = { rank: number; username: string; name: string; xp: number; level: number; mine: boolean };
export type Period = 'week' | 'month' | 'all';
export type Wotd = { found: boolean; word?: string; ar?: string; ipa?: string; example?: string; level?: string };

export const pointsMe = () => rpc('points_me') as Promise<Me>;
export const leaderboard = (p: Period) => rpc('leaderboard', { p_period: p }) as Promise<{ items: Row[]; me: { xp: number } }>;
export const treasure = () => rpc('treasure_claim') as Promise<{ xp: number }>;
export const shareAchievement = (kind: 'badge' | 'level', code: string | null = null) => rpc('share_achievement', { p_kind: kind, p_code: code }) as Promise<{ id: number; body: string }>;
export const profileBadges = (u: string) => pub('profile_badges', { p_username: u }) as Promise<{ items: string[]; level?: number }>;
export const wordOfDay = () => pub('word_of_day') as Promise<Wotd>;
export type Invite = { code: string; path: string; xp: number; invited: number; rewarded: number };
export const myInvite = () => rpc('my_invite') as Promise<Invite>;
export const inviteClaim = (code: string) => rpc('invite_claim', { p_code: code }) as Promise<{ ok: boolean; reason: string }>;
export const PERIODS: Period[] = ['week', 'month', 'all'];
export const BADGES = ['first_lesson', 'lessons_10', 'lessons_50', 'unit_1', 'unit_10', 'words_20', 'streak_3', 'streak_7', 'streak_30', 'xp_500', 'xp_5000'] as const;
/** Share (0..10) of the way through the current level, for the segment meter (no inline widths). */
export const levelSegments = (m: Pick<Me, 'xp' | 'level_from' | 'level_to'>): number => {
  const span = m.level_to - m.level_from;
  return span > 0 ? Math.max(0, Math.min(10, Math.floor(((m.xp - m.level_from) / span) * 10))) : 0;
};

export type Event = { id: number; kind: string; title: string; body: string; metric: string; goal: number; reward_xp: number; multiplier: number; starts_at: string; ends_at: string; running: boolean; mine: number; total: number; claimed: boolean; claimable: boolean };
export type BoardRow = { rank: number; username: string; name: string; value: number; mine: boolean };
export type HallRow = { id: number; kind: string; label: string; place: number; value: number; at: string; username: string; name: string };

export const eventsActive = () => rpc('events_active') as Promise<{ items: Event[] }>;
export const eventClaim = (id: number) => rpc('event_claim', { p_id: id }) as Promise<{ claimed: boolean; xp: number; value: number }>;
export const eventBoard = (id: number) => rpc('event_board', { p_id: id }) as Promise<{ id: number; title: string; goal: number; metric: string; items: BoardRow[] }>;
export const hallOfFame = () => pub('hall_of_fame') as Promise<{ items: HallRow[] }>;
export type Freeze = { today: string; this_week: string | null; covers_today: boolean; used: boolean; streak: number };
export const freezeStatus = () => rpc('freeze_status') as Promise<Freeze>;

export type Medal = { week: string; place: number; xp?: number };
export type Medals = { gold: number; silver: number; bronze: number; items: Medal[] };

export const medalsMe = () => rpc('medals_me') as Promise<Medals>;
export const profileMedals = (u: string) => pub('profile_medals', { p_username: u }) as Promise<Medals>;
/** The five bands the level card changes with: the card itself grows richer as the member climbs. */
export const levelTier = (level: number): 1 | 2 | 3 | 4 | 5 => (level >= 35 ? 5 : level >= 20 ? 4 : level >= 10 ? 3 : level >= 5 ? 2 : 1);
