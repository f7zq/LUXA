// Community calls: clubs, the weekly discussion, the question of the day, the suggestion box, stories, member of the
// month and the profile extras. Each one is a thin RPC; the server owns the limits, the approval state and the answer.
import { pub, rpc } from '../auth/api';

export type Who = { username: string; name: string; avatar?: string | null; premium?: boolean };
export type Club = { slug: string; name_ar: string; name_en: string; about: string | null; members: number; joined: boolean; closed: boolean };
export type Discussion = { topic: string; starts_at: string; live: boolean; post_id: number | null; comments: number };
export type Question = { day: string; question: string; options: string[]; my_choice: number | null; answer: number | null; counts: Record<string, number> | null };
export type Suggestion = { id: number; body: string; status: string; at: string; mine: boolean; author: Who; votes: number; voted: boolean };
export type Story = { id: number; title: string; body: string; at: string; author: Who; approved: boolean; mine: boolean };
export type Month = { month: string; member: Who; note: string | null };
export type Extras = {
  found: boolean;
  status_line?: string | null;
  expert_in?: string | null;
  titles?: string[];
  trophies?: { place: number; at: string }[];
  badges?: string[];
  member_of_month?: string | null;
  daily_goal?: { target: number; done: number };
};

export const MAX_SUGGESTION = 500;
export const MAX_STORY_TITLE = 80;
export const MAX_STORY_BODY = 1500;

export const clubs = () => rpc('clubs_list') as Promise<Club[]>;
export const clubJoin = (slug: string) => rpc('club_join', { p_slug: slug }) as Promise<number>;
export const clubLeave = (slug: string) => rpc('club_leave', { p_slug: slug }) as Promise<number>;
export const discussion = () => rpc('discussion_current') as Promise<Discussion | null>;
export const question = () => rpc('daily_question') as Promise<Question | null>;
export const answer = (choice: number) => rpc('daily_answer', { p_choice: choice }) as Promise<Question>;
export const suggestions = () => rpc('suggestions_list') as Promise<Suggestion[]>;
export const suggest = (body: string) => rpc('suggestion_add', { p_body: body }) as Promise<number>;
export const vote = (id: number) => rpc('suggestion_vote', { p_id: id }) as Promise<number>;
export const unvote = (id: number) => rpc('suggestion_unvote', { p_id: id }) as Promise<number>;
export const stories = () => rpc('stories_list') as Promise<Story[]>;
export const addStory = (title: string, body: string) => rpc('story_add', { p_title: title, p_body: body }) as Promise<number>;
export const memberOfMonth = () => rpc('member_of_month') as Promise<Month | null>;
// The public profile is readable signed out, so its extras read the same way the rest of that page does.
export const extras = (username: string) => pub('profile_extras', { p_username: username }) as Promise<Extras>;

/** Share of the votes an option holds, rounded; 0 when nobody answered yet. */
export const share = (counts: Record<string, number> | null, i: number): number => {
  const total = Object.values(counts ?? {}).reduce((a, b) => a + b, 0);
  return total ? Math.round(((counts?.[String(i)] ?? 0) / total) * 100) : 0;
};

export type OnlineRow = { person: Who; level: string; status_line: string | null; following: boolean; mutual: boolean; duel_open: boolean };
export const onlineNow = () => rpc('online_now') as Promise<{ count: number; items: OnlineRow[] }>;
