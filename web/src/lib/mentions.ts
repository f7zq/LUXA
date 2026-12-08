/* Mentions, kept as plain text. A picked member's handle is written into the comment in the same UR_ form the
   handle has everywhere else, so the stored body is already the plain-text fallback and no second format has to
   be kept in step with it. The @ is only the trigger while typing and never reaches the stored text. */
import { isMemberHandle } from '../content/members';

export const HANDLE_RE = /UR_[A-Za-z0-9_]+/g;

/** The handle a reader sees: the stored value carries the UR_ prefix, the screen never shows it. One function so
    every surface that prints a handle drops the same prefix instead of each keeping its own copy of the rule. */
export const stripHandle = (handle: string) => handle.replace(/^UR_/, '');

export type Draft = { text: string; caret: number };
export type Part = { text: string; mention: boolean };

/** The @ word the caret sits in, or null when the caret is not inside one. `start` is the index of the @. */
export function mentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, Math.max(0, Math.min(caret, text.length)));
  const at = before.lastIndexOf('@');
  if (at < 0) return null;
  /* An @ in the middle of a word is an address, not a mention trigger. */
  if (at > 0 && !/[\s(«"'،.:؛!?]/.test(before[at - 1])) return null;
  const query = before.slice(at + 1);
  if (query.length > 24) return null;
  if (/[\s@]/.test(query)) return null;
  return { start: at, query };
}

/** Replace the @ word under the caret with the handle and a trailing space, and say where the caret lands. */
export function applyMention(text: string, caret: number, handle: string): Draft {
  const q = mentionQuery(text, caret);
  const start = q ? q.start : caret;
  const before = text.slice(0, start);
  const after = text.slice(caret).replace(/^\s+/, '');
  const lead = before.length === 0 || /\s$/.test(before) ? '' : ' ';
  const head = `${before}${lead}${handle} `;
  return { text: `${head}${after}`, caret: head.length };
}

/** The body cut into plain runs and member handles, in reading order. */
export function splitMentions(text: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  for (const m of text.matchAll(HANDLE_RE)) {
    const at = m.index ?? 0;
    if (!isMemberHandle(m[0])) continue;
    if (at > last) parts.push({ text: text.slice(last, at), mention: false });
    parts.push({ text: m[0], mention: true });
    last = at + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), mention: false });
  return parts;
}

/** Start a reply to a member: their handle leads the text, and a second tap does not double it. */
export function startWithMention(text: string, handle: string): string {
  const body = text.replace(/^\s+/, '');
  const low = body.toLowerCase();
  if (low === handle.toLowerCase() || low.startsWith(handle.toLowerCase() + ' ')) return body;
  return `${handle} ${body}`;
}

/** The handles a body mentions, once each, for storing with the comment. */
export function mentionedHandles(text: string): string[] {
  const seen = new Set<string>();
  for (const m of text.matchAll(HANDLE_RE)) if (isMemberHandle(m[0])) seen.add(m[0]);
  return [...seen];
}
