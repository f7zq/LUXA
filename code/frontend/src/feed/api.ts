// Feed calls. Every call is a thin RPC: the server owns limits, the edit window, who may delete and who may pin.
import { rpc } from '../auth/api';

export type Who = { username: string; name: string; avatar?: string | null; premium?: boolean };
export type Poll = { options: string[]; votes: Record<string, number>; my_vote: number | null; closed: boolean };
export type Repost = { id: number; author: Who; excerpt: string; gone: boolean };
export type Post = {
  id: number; body: string; pinned: boolean; locked: boolean; at: string; edited: boolean; author: Who; mine: boolean;
  comments: number; reactions: Record<string, number>; my_reaction: string | null; poll?: Poll;
  thanks: number; thanks_mine: boolean; best_comment: number | null; repost?: Repost; pending?: boolean;
};
export type Comment = { id: number; parent: number | null; body: string; at: string; author: Who; mine: boolean; edited?: boolean; best?: boolean };
// A new member accepts the rules once, and the server remembers it. Until then the composer is replaced by the rules.
export type Rules = { needs: boolean; new: boolean; comment_cap: number; comments_today: number };
export type ScheduledPost = { id: number; body: string; scheduled_for: string; poll_options: string[] | null };
export const rulesState = () => rpc('rules_state') as Promise<Rules>;
export const rulesAccept = () => rpc('rules_accept') as Promise<void>;

export const KINDS = ['like', 'love', 'laugh', 'wow', 'clap'] as const;
export type Kind = (typeof KINDS)[number];

export const feedList = (before: number | null, following: boolean, tag: string | null = null) =>
  rpc('feed_list', { p_before: before, p_following: following, p_tag: tag }) as Promise<{ items: Post[] }>;
export const postCreate = (body: string, poll: string[] | null, hours: number | null, repostOf: number | null = null, scheduledFor: string | null = null) =>
  rpc('post_create', { p_body: body, p_poll: poll, p_hours: hours, p_repost_of: repostOf, p_scheduled_for: scheduledFor }) as Promise<Post>;
export const scheduledPosts = () => rpc('my_scheduled_posts') as Promise<{ items: ScheduledPost[] }>;
export const scheduledPostCancel = (id: number) => rpc('scheduled_post_cancel', { p_id: id }) as Promise<void>;
export const thankPost = (id: number) => rpc('post_thank', { p_id: id }) as Promise<number>;
export const unthankPost = (id: number) => rpc('post_unthank', { p_id: id }) as Promise<number>;
export const markBest = (commentId: number) => rpc('comment_best', { p_comment: commentId }) as Promise<void>;
export const statusLine = (username: string) => rpc('status_line', { p_username: username }) as Promise<string | null>;
export const setStatusLine = (text: string) => rpc('set_status_line', { p_text: text }) as Promise<void>;
export const postDelete = (id: number) => rpc('post_delete', { p_id: id });
/** Brings back a post the author just deleted, inside the server's five-minute window. */
export const postUndo = (id: number) => rpc('post_undo', { p_id: id });
export const postEdit = (id: number, body: string) => rpc('post_edit', { p_id: id, p_body: body });
export const postPin = (id: number, on: boolean) => rpc('post_pin', { p_id: id, p_on: on });
export const postLock = (id: number, on: boolean) => rpc('post_lock_comments', { p_id: id, p_on: on });
export const commentsList = (id: number) => rpc('comments_list', { p_post: id }) as Promise<{ items: Comment[] }>;
export const commentAdd = (id: number, body: string, parent: number | null) => rpc('comment_add', { p_post: id, p_body: body, p_parent: parent });
export const commentDelete = (id: number) => rpc('comment_delete', { p_id: id });
export const react = (id: number, kind: Kind) => rpc('react', { p_post: id, p_kind: kind }) as Promise<Post>;
export const pollVote = (id: number, choice: number) => rpc('poll_vote', { p_post: id, p_choice: choice }) as Promise<Post>;
export const commentEdit = (id: number, body: string) => rpc('comment_edit', { p_id: id, p_body: body });
export const reportComment = (id: number) => rpc('report_comment', { p_comment: id, p_reason: 'inappropriate' });
export const reportPost = (id: number, reason: string) => rpc('report_post', { p_post: id, p_reason: reason });
export const followSet = (username: string, on: boolean) => rpc('follow_set', { p_username: username, p_on: on });
export const followCounts = (username: string) => rpc('follow_counts', { p_username: username }) as Promise<{ found: boolean; followers?: number; following?: number; i_follow?: boolean }>;

export const MAX_POST = 1000;
export const MAX_COMMENT = 500;
/** Share of the votes a poll option holds, rounded; 0 when nobody voted. */
export const pollShare = (p: Poll, i: number): number => {
  const total = Object.values(p.votes).reduce((a, b) => a + b, 0);
  return total ? Math.round(((p.votes[String(i)] ?? 0) / total) * 100) : 0;
};
export const pollTotal = (p: Poll): number => Object.values(p.votes).reduce((a, b) => a + b, 0);
/** What the composer refuses before any call; the server enforces the same limits. */
export function composeBlock(body: string, opts: string[]): string | null {
  const b = body.trim();
  if (!b) return 'feedEmpty';
  if (b.length > MAX_POST) return 'feedTooLong';
  if (opts.length) { const o = opts.map((x) => x.trim()).filter(Boolean); if (o.length < 2 || o.length > 4) return 'feedPollOpts'; }
  return null;
}

/** Splits a post into plain text, #tags and @mentions so the page can link them. No HTML is ever built from user text. */
export type Piece = { t: 'text' | 'tag' | 'mention'; v: string };
export function pieces(body: string): Piece[] {
  const out: Piece[] = [];
  const re = /(^|[^\p{L}\p{N}_])([#@])([\p{L}\p{N}_]{1,30})/gu;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    const start = m.index + m[1].length;
    if (start > last) out.push({ t: 'text', v: body.slice(last, start) });
    out.push({ t: m[2] === '#' ? 'tag' : 'mention', v: m[3] });
    last = start + 1 + m[3].length;
  }
  if (last < body.length) out.push({ t: 'text', v: body.slice(last) });
  return out;
}
