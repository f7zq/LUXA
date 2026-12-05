// The robot gateway (Pages Function). The provider key lives here, in the server environment, and never reaches the browser.
// Authority stays in the database: api.bot_begin decides if a call is allowed, what masked text and lesson context the model
// gets, and api.bot_finish/bot_fail record the outcome. This function only makes the model turn and shapes the reply.
import { answerOf, BLOCKED_AR, FALLBACK_AR, pickProviders, plainText, safeReply, systemPrompt, userPrompt, type BotContext, type Provider } from '../lib/bot-core';

interface Env { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string; [k: string]: string | undefined }
type AskBody = { mode?: unknown; activity?: unknown; text?: unknown };
type BeginReply = {
  ok?: boolean; reason?: string; hint?: string; action?: string; answer?: string; answer_en?: string | null;
  text?: string; usage?: string; context?: BotContext; kids?: boolean; limit?: number; used?: number; max_tokens?: number;
  chain?: Provider[];
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const MODEL_TIMEOUT_MS = 12000;

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return json({ ok: false, reason: 'not_configured' }, 503);
  const auth = request.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json({ ok: false, reason: 'no_session' }, 401);

  let body: AskBody;
  try { body = (await request.json()) as AskBody; } catch { return json({ ok: false, reason: 'bad_request' }, 400); }
  const mode = typeof body.mode === 'string' && /^[a-z]{2,12}$/.test(body.mode) ? body.mode : 'free'; // the database decides which names are real
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const activity = typeof body.activity === 'string' && body.activity ? body.activity : null;
  if (!text) return json({ ok: false, reason: 'empty' }, 400);
  if (text.length > 600) return json({ ok: false, reason: 'too_long' }, 400);

  const rpc = async (fn: string, args: unknown): Promise<unknown> => {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: env.SUPABASE_ANON_KEY as string, authorization: auth },
      body: JSON.stringify(args),
    });
    const t = await r.text();
    if (!r.ok) throw new Error(`${fn}:${r.status}:${t.slice(0, 200)}`);
    return t ? JSON.parse(t) : null;
  };

  let begin: BeginReply;
  try {
    begin = (await rpc('bot_begin', { p_mode: mode, p_activity: activity, p_text: text })) as BeginReply;
  } catch {
    return json({ ok: false, reason: 'unavailable' }, 503);
  }

  if (!begin || begin.ok !== true) {
    return json({ ok: false, reason: begin?.reason ?? 'unavailable', hint: begin?.hint ?? null, limit: begin?.limit ?? null, used: begin?.used ?? null });
  }
  if (begin.action === 'answer') {
    return json({ ok: true, answer: begin.answer ?? '', answer_en: begin.answer_en ?? null, source: 'memory', left: leftOf(begin) });
  }
  if (begin.action !== 'model' || !begin.usage) return json({ ok: false, reason: 'unavailable' });

  const usage = begin.usage;
  const masked = begin.text ?? text;
  const ctx: BotContext = begin.context ?? { mode };

  // a test or a running challenge is off limits: the server says so, not the page, so the rule cannot be skipped
  try {
    const gate = (await rpc('bot_help_blocked', {})) as { blocked?: boolean; reason?: string } | null;
    if (gate?.blocked) {
      await rpc('bot_finish', { p_usage: usage, p_answer: BLOCKED_AR, p_provider: 'blocked', p_tokens: 0 }).catch(() => undefined);
      return json({ ok: true, answer: BLOCKED_AR, source: 'blocked', left: leftOf(begin) });
    }
  } catch { /* if the gate cannot be read, the turn continues: the system prompt still forbids the answers */ }
  const finish = async (answer: string, provider: string, tokens: number) => {
    try { await rpc('bot_finish', { p_usage: usage, p_answer: answer, p_provider: provider, p_tokens: tokens }); } catch { /* the answer still reaches the student */ }
  };

  // topics the robot must not improvise on: a fixed reply from here, not from a model
  const guard = safeReply(masked);
  if (guard) {
    await finish(guard, 'guard', 0);
    return json({ ok: true, answer: guard, source: 'guard', left: leftOf(begin) });
  }

  const providers = pickProviders(Array.isArray(begin.chain) ? begin.chain : [], env);
  const messages = [
    { role: 'system', content: systemPrompt(begin.kids === true, ctx) },
    { role: 'user', content: userPrompt(masked, ctx) },
  ];

  for (const p of providers) {
    const got = await callProvider(p, env[p.key_env] as string, messages, begin.max_tokens ?? 400);
    if (got) {
      const answer = plainText(got.text) || got.text;
      await finish(answer, p.name, got.tokens);
      return json({ ok: true, answer, source: p.name, left: leftOf(begin) });
    }
  }

  // nothing answered: record it as a failed turn (no quota spent) and put the question in the owner's queue
  let gap = false;
  try { gap = ((await rpc('bot_fail', { p_usage: usage, p_reason: 'provider_error' })) as { gap?: boolean } | null)?.gap === true; } catch { /* already recorded */ }
  return json({ ok: true, answer: FALLBACK_AR, source: 'fallback', gap, left: leftOf(begin) });
};

export const onRequestGet: PagesFunction<Env> = async () => json({ ok: false, reason: 'method' }, 405);

function leftOf(b: BeginReply): number | null {
  if (typeof b.limit !== 'number' || typeof b.used !== 'number') return null;
  return Math.max(0, b.limit - b.used);
}

async function callProvider(
  p: Provider,
  key: string,
  messages: { role: string; content: string }[],
  maxTokens: number,
): Promise<{ text: string; tokens: number } | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), MODEL_TIMEOUT_MS);
  try {
    const r = await fetch(`${p.base_url.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: p.model, messages, max_tokens: maxTokens, temperature: 0.3 }),
      signal: ctrl.signal,
    });
    if (!r.ok) return null;
    return answerOf(await r.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
