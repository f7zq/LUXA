import { busyTrack } from '../busy';
// Client for the LUXA proxy. The page only calls same-origin /api/*; Supabase and its keys are never in the browser.
import { store } from '../storage';
export type Session = { access_token: string; refresh_token: string; expires_at: number };
export type Factor = { id: string; factor_type: string; status: string };
export type AuthUser = { id: string; email?: string; factors?: Factor[] };
export type Me = { id: string; username: string | null; display_name: string | null; avatar_key: string | null; country: string | null; governorate: string | null; hide_location: boolean; kids_mode: boolean; completed: boolean; roles: string[];
  // the server's kids lock (migration 046/048): a kids account is locked until its package is active
  locked?: boolean; lock_reason?: string | null; kids_games?: boolean;
  // a closed account (retention, 30 days) stops working and is erased after the window
  closed?: boolean;
  // the staging preview runs without the staff second factor (setting preview_mode, off unless set)
  preview?: boolean;
  // an active paid plan: the gold frame, the gold name and the cover follow it, everywhere the member appears
  premium?: boolean };
export const verifiedTotp = (u: AuthUser): Factor | undefined => (u.factors ?? []).find((f) => f.factor_type === 'totp' && f.status === 'verified');
export class ApiError extends Error {
  constructor(public status: number, public code: string, msg: string) { super(msg); }
}
/** True only when the staff second-factor gate itself refused: any other failure is a different problem and must not read as "needs 2FA". */
export const isAalGate = (e: unknown): boolean =>
  e instanceof ApiError && (e.status === 403 || e.status === 401) && /second factor|aal2|mfa/i.test(e.message + ' ' + e.code);
const KEY = 'luxa.session';
let mem: Session | null = null;
export function getSession(): Session | null {
  if (mem) return mem;
  try { const v = store.get(KEY); if (v) { const s = JSON.parse(v) as Session; if (typeof s.access_token === 'string' && typeof s.refresh_token === 'string') mem = s; } } catch { /* corrupt JSON: treat as signed out */ }
  return mem;
}
export function setSession(s: Session | null) {
  mem = s;
  store.set(KEY, s ? JSON.stringify(s) : null);
}
function norm(j: Record<string, unknown>): Session {
  const exp = typeof j.expires_at === 'number' ? j.expires_at : Math.floor(Date.now() / 1000) + Number(j.expires_in ?? 3600);
  return { access_token: String(j.access_token), refresh_token: String(j.refresh_token), expires_at: exp };
}
const call = (path: string, init: { method?: string; body?: unknown; token?: string | null } = {}): Promise<unknown> => busyTrack(callRaw(path, init));
async function callRaw(path: string, init: { method?: string; body?: unknown; token?: string | null } = {}): Promise<unknown> {
  const h: Record<string, string> = {};
  if (init.body !== undefined) h['content-type'] = 'application/json';
  if (init.token) h.authorization = 'Bearer ' + init.token;
  let r: Response;
  try { r = await fetch('/api/' + path, { method: init.method ?? 'POST', headers: h, body: init.body === undefined ? undefined : JSON.stringify(init.body), credentials: 'omit' }); }
  catch { throw new ApiError(0, 'network', 'network'); }
  let j: unknown = null;
  const t = await r.text();
  try { j = t ? JSON.parse(t) : null; } catch { j = null; }
  if (!r.ok) {
    const o = (j ?? {}) as Record<string, unknown>;
    const code = String(o.error_code ?? o.code ?? o.error ?? 'error');
    throw new ApiError(r.status, code, String(o.msg ?? o.message ?? o.error_description ?? o.error ?? 'error'));
  }
  return j;
}
/** Where the browser goes to start a Google sign-in. The return address is this site's own page, never a key. */
export const googleStart = (back: string): string => '/api/auth/authorize?provider=google&redirect_to=' + encodeURIComponent(back);
/** The page Google sends the member back to; it is also the address the provider must allow as a redirect. */
export const googleBackUrl = (): string => location.origin + '/auth/google';

let refreshing: Promise<Session | null> | null = null;
export async function refresh(): Promise<Session | null> {
  const cur = getSession();
  if (!cur) return null;
  refreshing ??= call('auth/token?grant_type=refresh_token', { body: { refresh_token: cur.refresh_token } })
    .then((j) => { const s = norm(j as Record<string, unknown>); setSession(s); return s; })
    .catch((e: unknown) => { if (e instanceof ApiError && e.status !== 0) setSession(null); return null; })
    .finally(() => { refreshing = null; });
  return refreshing;
}
async function token(): Promise<string | null> {
  let s = getSession();
  if (!s) return null;
  if (s.expires_at - 30 < Date.now() / 1000) s = await refresh();
  return s?.access_token ?? null;
}
async function authed(path: string, init: { method?: string; body?: unknown } = {}): Promise<unknown> {
  const t = await token();
  if (!t) throw new ApiError(401, 'no_session', 'not signed in');
  try { return await call(path, { ...init, token: t }); }
  catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    const s = await refresh(); // the session may have been ended elsewhere: try once with a fresh token, else sign out
    if (!s) { setSession(null); throw e; }
    return call(path, { ...init, token: s.access_token });
  }
}
export const rpc = (fn: string, args: unknown = {}) => authed('rpc/' + fn, { body: args });

/** A call any visitor may make: a signed-out browser sends no token, and a broken session never blocks it. */
export async function pub(fn: string, args: unknown = {}): Promise<unknown> {
  let t: string | null = null;
  try { t = await token(); } catch { t = null; }
  return call('rpc/' + fn, { body: args, token: t });
}

export async function signUp(email: string, password: string): Promise<{ needsConfirm: boolean }> {
  const j = (await call('auth/signup', { body: { email, password, data: {} } })) as Record<string, unknown>;
  if (typeof j.access_token === 'string') { setSession(norm(j)); return { needsConfirm: false }; }
  return { needsConfirm: true };
}
export async function signIn(email: string, password: string): Promise<AuthUser> {
  const j = (await call('auth/token?grant_type=password', { body: { email, password } })) as Record<string, unknown>;
  setSession(norm(j));
  return j.user as AuthUser;
}
export async function signOut(): Promise<void> {
  try { const t = getSession()?.access_token; if (t) await call('auth/logout?scope=local', { token: t }); } catch { /* already gone */ }
  setSession(null);
}
export async function confirmToken(tokenHash: string, type: string): Promise<void> {
  const j = (await call('auth/verify', { body: { token_hash: tokenHash, type } })) as Record<string, unknown>;
  if (typeof j.access_token === 'string') setSession(norm(j));
}
export const resendConfirm = (email: string) => call('auth/resend', { body: { type: 'signup', email } });
export const requestReset = (email: string) => call('auth/recover', { body: { email } });
export async function setNewPassword(password: string): Promise<void> { await authed('auth/user', { method: 'PUT', body: { password } }); }
export async function getUser(): Promise<AuthUser> { return (await authed('auth/user', { method: 'GET' })) as AuthUser; }

export const me = () => rpc('me') as Promise<Me>;
export const usernameAvailable = (u: string) => rpc('username_available', { u }) as Promise<boolean>;
export const completeProfile = (a: { username: string; display: string; birthYear: number; country: string; gov: string; hide: boolean; avatar: string }) =>
  rpc('complete_profile', { p_username: a.username, p_display: a.display, p_birth_year: a.birthYear, p_country: a.country, p_gov: a.gov, p_hide: a.hide, p_avatar: a.avatar }) as Promise<Me>;
export type SessionRow = { id: string; created_at: string; updated_at: string; user_agent: string; current: boolean };
export const listSessions = () => rpc('list_sessions') as Promise<SessionRow[]>;
export type Style = { frame: string; name_color: string };
export const myStyle = () => rpc('my_style') as Promise<Style>;
export const setStyle = (frame: string, color: string) => rpc('set_style', { p_frame: frame, p_color: color }) as Promise<Style>;
export const revokeSession = (id: string) => rpc('revoke_session', { p_id: id });
export const recoveryLeft = () => rpc('recovery_codes_left') as Promise<number>;
export const makeRecoveryCodes = () => rpc('generate_recovery_codes') as Promise<string[]>;
export const registerDevice = (hash: string) => rpc('register_device', { p_hash: hash }) as Promise<{ accounts_on_device: number }>;
export const exportData = () => rpc('export_my_data') as Promise<unknown>;
export const deleteAccount = (password: string) => rpc('delete_my_account', { p_confirm: 'DELETE', password });

export type Enroll = { id: string; secret: string; uri: string; svg: string };
export async function mfaEnroll(): Promise<Enroll> {
  const j = (await authed('auth/factors', { body: { factor_type: 'totp', friendly_name: 'LUXA-' + Date.now().toString(36) } })) as { id: string; totp: { secret: string; uri: string; qr_code: string } };
  const raw = j.totp.qr_code;
  const svg = /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)?<svg[\s>]/.test(raw) ? 'data:image/svg+xml;utf-8,' + encodeURIComponent(raw) : '';
  return { id: j.id, secret: j.totp.secret, uri: j.totp.uri, svg };
}
export async function mfaVerify(factorId: string, code: string): Promise<void> {
  const c = (await authed('auth/factors/' + factorId + '/challenge', { body: {} })) as { id: string };
  const j = (await authed('auth/factors/' + factorId + '/verify', { body: { challenge_id: c.id, code } })) as Record<string, unknown>;
  setSession(norm(j));
}
export const mfaUnenroll = (factorId: string) => authed('auth/factors/' + factorId, { method: 'DELETE' });
export const mfaRecover = (code: string) => authed('mfa/recover', { body: { code } });
