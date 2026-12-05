// Chat and notification calls. The server owns who may read or write a room, slow mode, purge and the language bot.
import { ApiError, getSession, refresh, rpc } from '../auth/api';

export type Who = { username: string; name: string; level?: string | null };
export type Poll = { q: string; total: number; mine: number | null; opts: { t: string; n: number }[] };
export type Sticker = { id: string; label: string };
export type Msg = { id: number; body: string; at: string; edited: boolean; pinned: boolean; bot: boolean; mine: boolean; reply_to: number | null; starred: boolean; author: Who; role: string | null; fwd: string | null; image: boolean; sticker: string | null; poll: Poll | null };
export type RoomRow = { room: string; status: 'pending' | 'accepted' | 'declined'; incoming: boolean; with: Who; unread: number; pinned: boolean; muted: boolean };
export type Notif = { id: number; kind: string; body: string; ref: string | null; at: string; read: boolean; held: boolean; n: number; ids: number[] };
export type NotifPrefs = { quiet_from: number | null; quiet_to: number | null; group_same: boolean };
export type NotifBox = { unread: number; held: number; muted: string[]; prefs: NotifPrefs; items: Notif[] };
export const MAX_MSG = 500;
export const POLL_MS = 5000;

export const chatList = (room: string, after = 0) => rpc('chat_list', { p_room: room, p_after: after }) as Promise<{ items: Msg[]; first_unread: number | null }>;
export const chatSend = (room: string, body: string, reply: number | null) => rpc('chat_send', { p_room: room, p_body: body, p_reply: reply });
/** Members edit their own message for 15 minutes; the server enforces it, this only hides a button that would be refused. */
export const inEditWindow = (at: string): boolean => Date.now() - new Date(at).getTime() < 15 * 60 * 1000;
export const chatEdit = (id: number, body: string) => rpc('chat_edit', { p_id: id, p_body: body });
export const chatDelete = (id: number) => rpc('chat_delete', { p_id: id });
export const chatPin = (id: number, on: boolean) => rpc('chat_pin', { p_id: id, p_on: on });
/** A star is the reader's own bookmark on a message; the server checks he may read that room. */
export const chatStar = (id: number, on: boolean) => rpc('chat_star', { p_id: id, p_on: on }) as Promise<boolean>;
export const reportChat = (id: number) => rpc('report_chat', { p_msg: id, p_reason: 'inappropriate' });
export const chatBlock = (username: string, on: boolean) => rpc('chat_block', { p_username: username, p_on: on });
export const dmRequest = (username: string) => rpc('dm_request', { p_username: username }) as Promise<{ room: string; status: string }>;
export const dmAnswer = (room: string, accept: boolean) => rpc('dm_answer', { p_room: room, p_accept: accept });
export const chatPoll = (room: string, question: string, options: string[]) => rpc('chat_poll', { p_room: room, p_question: question, p_options: options }) as Promise<{ id: number }>;
export const chatVote = (msg: number, choice: number) => rpc('chat_vote', { p_msg: msg, p_choice: choice }) as Promise<Poll>;
/** Tells the room I am typing; the answer lists who else is, so it doubles as the read while I write. */
export const chatTyping = (room: string) => rpc('chat_typing', { p_room: room }) as Promise<Who[]>;
/** Who else is typing right now, without recording the reader as typing. */
export const chatTypingState = (room: string) => rpc('chat_typing_state', { p_room: room }) as Promise<Who[]>;
export const chatStickers = () => rpc('chat_stickers') as Promise<Sticker[]>;
export const chatSticker = (room: string, id: string) => rpc('chat_sticker', { p_room: room, p_id: id });
export const chatForward = (id: number, room: string) => rpc('chat_forward', { p_id: id, p_room: room });
/** Silences one conversation for this member only; the messages still arrive, the badge stays quiet. */
export const chatMute = (room: string, on: boolean, hours: number | null = null) => rpc('chat_mute', { p_room: room, p_on: on, p_hours: hours }) as Promise<{ room: string; muted: boolean; until: string | null }>;
export const chatMutes = () => rpc('chat_mutes') as Promise<{ room: string; until: string | null }[]>;
/** Pins a private chat to the top of this member's own list; the server allows five. */
export const chatRoomPin = (room: string, on: boolean) => rpc('chat_room_pin', { p_room: room, p_on: on });
export const chatRooms = () => rpc('chat_rooms') as Promise<{ rooms: RoomRow[]; alerts: number }>;
export const notifList = () => rpc('notif_list') as Promise<NotifBox>;
export const notifReadGroup = (ids: number[]) => rpc('notif_read_group', { p_ids: ids });
export const notifPrefs = () => rpc('notif_prefs_get') as Promise<NotifPrefs>;
/** Quiet hours hold notifications instead of dropping them; the server keeps the window and releases what it held. */
export const setNotifPrefs = (from: number | null, to: number | null, group: boolean) => rpc('notif_prefs_set', { p_quiet_from: from, p_quiet_to: to, p_group: group }) as Promise<NotifPrefs>;
export const notifRead = (id: number | null = null) => rpc('notif_read', { p_id: id });
export const notifMute = (kind: string, on: boolean) => rpc('notif_mute', { p_kind: kind, p_on: on });
export const MUTABLE = ['comment', 'reply', 'mention', 'follow', 'dm', 'streak', 'remind'] as const;
export const REMINDER_HOURS = [17, 18, 19, 20, 21, 22] as const;
export type Reminder = { hour: number; enabled: boolean; set: boolean; sent_today: boolean };
export const myReminder = () => rpc('my_reminder') as Promise<Reminder>;
export const setReminder = (hour: number, on: boolean) => rpc('set_reminder', { p_hour: hour, p_on: on }) as Promise<{ hour: number; enabled: boolean }>;
/** The member's own study reminder: the server sends at most one a day, after his hour, and only if he has not studied yet. */
export const reminderCheck = () => rpc('reminder_check') as Promise<{ sent: boolean; reason?: string }>;
/** Asks the server whether the streak is about to die today; it writes at most one warning a day and nothing else. */
export const streakCheck = () => rpc('streak_check') as Promise<{ alerted: boolean; reason?: string; streak?: number }>;

/** A message made only of emoji is shown large. Pure view logic; nothing is sent differently. */
export const emojiOnly = (s: string): boolean => /^(?:\p{Extended_Pictographic}|\s|\u200d|\ufe0f)+$/u.test(s);
/** The room's error from a server refusal, as a string key for the page. */
export function errKey(e: unknown): string {
  const m = String((e as Error)?.message ?? '');
  const code = String((e as ApiError)?.code ?? '');
  if (code === 'quota') return 'chatStorageFull';
  if (code === 'disabled') return 'chatImageDisabled';
  if (code === 'usage_unavailable' || code === 'resource_check_failed') return 'chatStorageUnavailable';
  if (code === 'too_big') return 'chatImageTooBig';
  if (m.includes('word blocked')) return 'wordBlocked';
  if (m.includes('slow')) return 'chatSlow';
  if (m.includes('suspended') || m.includes('banned')) return 'feedBlocked';
  if (m.includes('pin limit')) return 'chatPinLimit';
  if (m.includes('forbidden')) return 'chatForbidden';
  return 'errGeneric';
}
/** Where a notification leads. */
export function notifTarget(n: Notif): string {
  if (n.kind === 'streak') return '/points';
  if (!n.ref) return '/community';
  if (n.ref.startsWith('post:')) return '/community';
  if (n.ref.startsWith('u:')) return '/u/' + n.ref.slice(2);
  return '/chat';
}

async function token(): Promise<string> {
  let s = getSession();
  if (s && s.expires_at - 30 < Date.now() / 1000) s = await refresh();
  if (!s) throw new ApiError(401, 'no_session', 'not signed in');
  return s.access_token;
}
/** Team only: the route stores the picture and posts the message; the server refuses anyone else. */
export async function chatImageSend(room: string, blob: Blob, caption: string): Promise<void> {
  const t = await token();
  const r = await fetch('/api/chat-image?room=' + encodeURIComponent(room) + '&cap=' + encodeURIComponent(caption.slice(0, 200)), { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': blob.type }, body: blob, credentials: 'omit' });
  if (!r.ok) {
    let reason = 'image_failed';
    try { reason = ((await r.json()) as { error?: string }).error ?? reason; } catch { /* keep the generic error */ }
    throw new ApiError(r.status, reason, reason);
  }
}
/** An <img src> cannot carry the token, so the bytes come back as an object URL; the caller revokes it. */
export async function chatImageUrl(msg: number): Promise<string> {
  const t = await token();
  const r = await fetch('/api/chat-image?msg=' + msg, { headers: { authorization: 'Bearer ' + t }, credentials: 'omit' });
  if (!r.ok) throw new ApiError(r.status, 'image_failed', 'image_failed');
  return URL.createObjectURL(await r.blob());
}
