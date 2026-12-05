// Public profile read. It is the only page that shows another member, and the server sends only what that
// member's own privacy switch allows.
import { pub, rpc } from '../auth/api';
import type { Profile } from './format';

export const publicProfile = (username: string) => pub('public_profile', { p_username: username }) as Promise<Profile>;
export type Style = { frame: string; name_color: string; cover?: string };
export const profileStyle = (username: string) => pub('profile_style', { p_username: username }) as Promise<Style>;

export type Medal = { week: string; place: number };
export type Medals = { gold: number; silver: number; bronze: number; items: Medal[] };
export const profileMedals = (username: string) => pub('profile_medals', { p_username: username }) as Promise<Medals>;

// Comparing progress with a friend needs both sides to follow each other; the server says mutual=false otherwise.
export type Side = { name: string; level: string; streak: number; lessons: number; words: number; badges: number; certs: number };
export type Compare = { mutual: boolean; me?: Side; them?: Side };
export const friendCompare = (username: string) => rpc('friend_compare', { p_username: username }) as Promise<Compare>;
export type Duel = { id: number; goal: number; status: string; ends: string; mine: boolean; them: { name: string; username: string; avatar?: string | null }; my_lessons: number; their_lessons: number };
export const duelsMine = () => rpc('duels_mine') as Promise<{ items: Duel[] }>;
export const duelSend = (username: string, goal: number) => rpc('duel_send', { p_username: username, p_goal: goal }) as Promise<number>;
export const duelAnswer = (id: number, ok: boolean) => rpc('duel_answer', { p_id: id, p_ok: ok }) as Promise<void>;


export type ProfilePost = {
  id: number; body: string; pinned: boolean; locked: boolean; at: string; edited: boolean;
  author: { username: string; name: string; avatar?: string | null; premium?: boolean };
  mine: boolean; comments: number; reactions: Record<string, number>; my_reaction: string | null;
  poll?: { options: string[]; votes: Record<string, number>; my_vote: number | null; closed: boolean };
};
export type ProfilePosts = { found: boolean; items: ProfilePost[]; total: number; has_more?: boolean };
export type ProfileSocialStats = { found: boolean; posts: number; followers: number; following: number; i_follow: boolean; is_self: boolean };
export const profilePosts = (username: string) => pub('profile_posts', { p_username: username }) as Promise<ProfilePosts>;
export const profileSocialStats = (username: string) => pub('profile_social_stats', { p_username: username }) as Promise<ProfileSocialStats>;
export type ProfileConnection = { username: string; name: string; avatar?: string | null; premium: boolean; i_follow: boolean };
export type ProfileConnections = { found: boolean; items: ProfileConnection[]; total: number; has_more: boolean; next_cursor?: string | null };
export const profileConnections = (username: string, kind: 'followers' | 'following', after?: string | null) =>
  pub('profile_connections', { p_username: username, p_kind: kind, p_after: after ?? null }) as Promise<ProfileConnections>;
export type ProfileUpdate = { display_name: string; bio: string; location_hidden: boolean };
export const profileUpdate = (displayName: string, bio: string, hideLocation: boolean) =>
  rpc('profile_update', { p_display_name: displayName, p_bio: bio, p_hide_location: hideLocation }) as Promise<ProfileUpdate>;
