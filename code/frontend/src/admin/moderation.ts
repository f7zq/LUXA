// Pure decisions for the moderation panel (mockup 08).
// The server owns every rule; this file only mirrors them so the page hides what the server would refuse and
// labels what it returned. Nothing here is a permission check: the RPC refuses, the page just does not offer.
export type Standing = { warnings: number; suspended_until: string | null; banned_at: string | null; ban_kind: string | null };
export type TargetKind = 'user' | 'post' | 'comment' | 'chat';
export type ModReport = {
  id: number; kind: TargetKind; target_id: string | null; reason: string; note: string | null;
  status: 'open' | 'reviewing' | 'closed'; created_at: string; reporter: string;
  snapshot?: { body: string; room: string; sent_at: string; sender: string | null; sender_name: string | null } | null;
  target_user: string | null; target_standing: Standing | null;
  decision: string | null; decided_at: string | null; decision_note: string | null;
  assigned_to: string | null; assigned_mine: boolean;
};
export type ModCounts = { open: number; reviewing: number; closed: number };
/** A saved reply the team sends often, kept on the server so everyone sends the same words. */
export type CannedReply = { id: number; body: string; by: string | null; at: string };
export type LookupRow = { id: string; username: string; display_name: string | null; roles: string[]; standing: Standing; created_at: string };
export type Banned = { id: string; username: string; display_name: string | null; banned_at: string; kind: string | null; approvals: number };
export type LogRow = { id: number; action: string; reason: string | null; days: number | null; report_id: number | null; at: string; actor: string; target: string | null };

export const FILTERS = ['all', 'open', 'reviewing', 'closed'] as const;
export type Filter = (typeof FILTERS)[number];
export type ReportDecision = 'delete' | 'warn' | 'suspend' | 'dismiss';
export type MemberAction = 'warn' | 'suspend' | 'unban' | 'ban' | 'clear_warnings';

export const filterKey = (f: Filter) => 'modFilter' + f[0].toUpperCase() + f.slice(1);
export const countOf = (c: ModCounts) => c.open + c.reviewing + c.closed;

/** Which decisions a report still offers: a closed report offers none. */
export function reportActions(r: ModReport): ReportDecision[] {
  return r.status === 'closed' ? [] : ['delete', 'warn', 'suspend', 'dismiss'];
}
export const needsDays = (a: string) => a === 'suspend';
export const needsReason = (a: string) => a === 'warn' || a === 'suspend' || a === 'ban';
export const validDays = (n: number) => Number.isInteger(n) && n >= 1 && n <= 3650;

/** Refused in the page before any call; the same limits the server enforces. */
export function decideBlock(action: string, reason: string, days: number): string | null {
  if (!['delete', 'warn', 'suspend', 'dismiss'].includes(action)) return 'modBadAction';
  if (needsReason(action) && !reason.trim()) return 'modNeedReason';
  if (needsDays(action) && !validDays(days)) return 'modNeedDays';
  return null;
}
export function memberBlock(action: string, reason: string, days: number): string | null {
  if (!['warn', 'suspend', 'unban', 'ban', 'clear_warnings'].includes(action)) return 'modBadAction';
  if (needsReason(action) && !reason.trim()) return 'modNeedReason';
  if (needsDays(action) && !validDays(days)) return 'modNeedDays';
  return null;
}

/** The standing the server returned, read as one of four states. */
export function standingTone(s: Standing | null, now = Date.now()): 'banned' | 'suspended' | 'warned' | 'clean' {
  if (!s) return 'clean';
  if (s.banned_at) return 'banned';
  if (s.suspended_until && new Date(s.suspended_until).getTime() > now) return 'suspended';
  if (s.warnings > 0) return 'warned';
  return 'clean';
}
export const standingKey = (tone: string) => 'modStand' + tone[0].toUpperCase() + tone.slice(1);

/** The two-person rule for a permanent ban, mirrored for display only. */
export function banState(approvals: number): 'none' | 'one' | 'banned' {
  return approvals >= 2 ? 'banned' : approvals === 1 ? 'one' : 'none';
}
export const banKey = (s: string) => (s === 'banned' ? 'modBanDone' : s === 'one' ? 'modBanOne' : 'modBanStart');

const ACTION_KEYS: Record<string, string> = {
  warn: 'modActWarn', suspend: 'modActSuspend', ban: 'modActBan', unban: 'modActUnban',
  dismiss: 'modActDismiss', content_deleted: 'modActDelete', content_edited: 'modActEdit', note: 'modActNote',
};
export const actionKey = (a: string) => ACTION_KEYS[a] ?? 'modActNote';
const KIND_KEYS: Record<string, string> = { user: 'modKindUser', post: 'modKindPost', comment: 'modKindComment', chat: 'modKindChat' };
/** The server stores a reason key (abuse, spam, inappropriate, other); free text from older reports is shown as written. */
const REASON_KEYS = ['abuse', 'spam', 'inappropriate', 'other'];
export const reasonKey = (r: string) => (REASON_KEYS.includes(r) ? 'modReason_' + r : r);
export const kindKey = (k: string) => KIND_KEYS[k] ?? 'modKindUser';

/** Staff rows are shown but never moderated from here; the server refuses it as well. */
export const isProtected = (roles: string[]) => roles.some((r) => r === 'owner' || r === 'admin' || r === 'moderator');
export const isStaff = (roles?: string[]) => !!roles && (roles.includes('owner') || roles.includes('admin') || roles.includes('moderator'));

/** A short, local date for the log and the report line. */
export const shortDate = (iso: string | null) => (iso ? iso.slice(0, 16).replace('T', ' ') : '');
