// Robot client: config and history come from the server functions; the question goes through the gateway (/api/bot),
// where the provider key lives. Nothing here decides the daily limit, the age band or the answer.
import { ApiError, getSession, refresh, rpc } from '../auth/api';

export type BotConfig = { enabled: boolean; band: string; kids: boolean; limit: number; used: number; left: number; notice: string };
export type BotMode = 'free' | 'lesson' | 'roleplay' | 'plan' | 'exam' | 'cv' | 'phrases' | 'mistakes' | 'formal' | 'assess' | 'pronounce' | 'speaking' | 'interests' | 'stories' | 'work' | 'parent';
export type BotMsg = { role: 'user' | 'bot'; body: string; provider: string | null; mode: string; at: string };
export type AskReply = { ok: boolean; answer?: string; source?: string; reason?: string; hint?: string | null; gap?: boolean; left?: number | null };

export const botConfig = () => rpc('bot_config') as Promise<BotConfig>;
export const botHistory = (limit = 30) => rpc('bot_history', { p_limit: limit }) as Promise<BotMsg[]>;

async function token(): Promise<string | null> {
  let s = getSession();
  if (!s) return null;
  if (s.expires_at - 30 < Date.now() / 1000) s = await refresh();
  return s?.access_token ?? null;
}

async function post(text: string, mode: BotMode, activity: string | null): Promise<AskReply> {
  const t = await token();
  if (!t) throw new ApiError(401, 'no_session', 'not signed in');
  const r = await fetch('/api/bot', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t },
    body: JSON.stringify({ mode, activity, text }),
    credentials: 'omit',
  });
  const body = (await r.text()) || '{}';
  let j: AskReply;
  try { j = JSON.parse(body) as AskReply; } catch { throw new ApiError(r.status, 'bad_reply', 'bad reply'); }
  if (!r.ok && r.status !== 200) throw new ApiError(r.status, j.reason ?? 'error', j.reason ?? 'error');
  return j;
}

export async function botAsk(text: string, mode: BotMode = 'free', activity: string | null = null): Promise<AskReply> {
  try { return await post(text, mode, activity); }
  catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    const s = await refresh(); // the session may have ended elsewhere: try once, else let the caller sign out
    if (!s) throw e;
    return post(text, mode, activity);
  }
}
