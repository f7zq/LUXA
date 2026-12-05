// Pure helpers for certificates: labels, states and the shape of a verification code.
// The server computes eligibility and the code; this file only decides how to show them and what to send back.
export type Level = { level: string; ord: number; total: number; done: number; mastery: number; units_total: number; units_passed: number; eligible: boolean; done_at: string | null; code: string };
export type Grand = { eligible: boolean; levels_total: number; levels_done: number; mastery: number; done_at: string | null; code: string };
export type Certs = { levels: Level[]; grand: Grand };
export type VerifyResult = { valid: boolean; kind?: 'level' | 'grand'; level?: string | null; name?: string; mastery?: number; levels_done?: number; levels_total?: number; done_at?: string | null };

/** earned | in progress | untouched — the state a level row shows. */
export function levelState(l: Level): 'earned' | 'progress' | 'empty' {
  if (l.eligible) return 'earned';
  return l.done > 0 ? 'progress' : 'empty';
}
export const stateKey = (s: string) => 'certState' + s[0].toUpperCase() + s.slice(1);

/** A mastery percentage is always a whole number between 0 and 100. */
export const pct = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0);

/** The code as the server prints it: ten upper-case hex characters, grouped 5+5 for reading aloud. */
export function codeGroups(code: string): string {
  const c = (code ?? '').toUpperCase().replace(/[^0-9A-F]/g, '');
  return c.length === 10 ? c.slice(0, 5) + '-' + c.slice(5) : c;
}
export const codeOk = (code: string) => /^[0-9A-F]{10}$/.test((code ?? '').toUpperCase().replace(/[^0-9A-F]/g, ''));

/** What the verify form refuses before it asks the server. */
export function verifyBlock(username: string, code: string): string | null {
  const u = username.trim();
  const c = (code ?? '').replace(/[^0-9a-fA-F]/g, '');
  if (!u || u.length > 40) return 'verifyNeedUser';
  if (!c) return 'verifyNeedCode';
  if (c.length !== 10) return 'verifyCodeShape';
  return null;
}

/** A local date, pinned left to right so the digits never reorder inside Arabic text. */
export const shortDate = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '');

/** The public link to a verification page for one member and one code. */
export const verifyHref = (username: string, code: string) => `/verify/certificate?u=${encodeURIComponent(username)}&c=${encodeURIComponent(code)}`;

/** The label a level carries in the dictionary, falling back to the server's own name. */
export const levelLabel = (level: string, t: (k: string) => string) => t('certLevel' + level.replace(/[^A-Za-z0-9]/g, '')) || level;
