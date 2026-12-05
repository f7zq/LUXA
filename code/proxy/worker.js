// LUXA proxy Worker. The browser only talks to this origin; Supabase is never called directly from the page.
// Env: SUPABASE_URL, SUPABASE_ANON_KEY (secret), SERVICE_KEY (secret, used only by mfa/recover), ALLOWED_ORIGIN.
const AUTH_ALLOW = new Set(['signup', 'token', 'logout', 'recover', 'verify', 'user', 'resend', 'otp', 'factors', 'reauthenticate', 'authorize', 'callback']);
const RPC_ALLOW = new Set(['me', 'username_available', 'complete_profile', 'list_sessions', 'revoke_session', 'generate_recovery_codes', 'recovery_codes_left', 'use_recovery_code', 'register_device', 'export_my_data', 'delete_my_account', 'admin_grant_role', 'admin_block_device']);
const STRICT_AUTH = new Set(['recover', 'resend', 'otp', 'signup']);
const STRICT_RPC = new Set(['use_recovery_code', 'delete_my_account']);
const LIMITS = { auth: [20, 60], rpc: [120, 60], strict: [5, 60] }; // [requests, seconds] per IP and bucket
const MAX_BODY = 16 * 1024;
const SEGMENT = /^[A-Za-z0-9-]{1,64}$/;
const hits = new Map();

function limited(ip, bucket, now = Date.now()) {
  const [max, secs] = LIMITS[bucket];
  const key = bucket + ':' + ip;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < secs * 1000);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < 60000)) hits.delete(k);
  return recent.length > max;
}
function corsHeaders(env, origin) {
  const h = new Headers({ Vary: 'Origin' });
  if (origin && origin === env.ALLOWED_ORIGIN) {
    h.set('Access-Control-Allow-Origin', origin);
    h.set('Access-Control-Allow-Headers', 'authorization, content-type');
    h.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    h.set('Access-Control-Max-Age', '600');
  }
  return h;
}
function safeHeaders(env, origin, type) {
  const h = corsHeaders(env, origin);
  h.set('content-type', type);
  h.set('cache-control', 'no-store');
  h.set('x-content-type-options', 'nosniff');
  return h;
}
function reply(env, origin, status, body, extra = {}) {
  const h = safeHeaders(env, origin, 'application/json');
  for (const [k, v] of Object.entries(extra)) h.set(k, v);
  return new Response(JSON.stringify(body), { status, headers: h });
}
const fail = (env, origin, status, error, extra) => reply(env, origin, status, { error }, extra);
const tooMany = (env, origin) => fail(env, origin, 429, 'too many requests', { 'retry-after': '60' });
const supabase = (env, path, { headers = {}, ...init } = {}) => fetch(env.SUPABASE_URL + path, { ...init, headers: { apikey: env.SUPABASE_ANON_KEY, ...headers } });
const whoami = async (env, authorization) => {
  const r = await supabase(env, '/auth/v1/user', { headers: { authorization } });
  return r.ok ? r.json() : null;
};
async function readBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const text = await req.text();
  return text.length > MAX_BODY ? null : text;
}
const parseJson = (text) => { try { return JSON.parse(text || '{}'); } catch { return null; } };

// Delete needs a fresh password check: the client sends the password; we verify it with Supabase, then call the RPC without it.
async function deleteBody(env, authorization, body) {
  const j = parseJson(body);
  if (!j) return { status: 400, error: 'bad json' };
  const user = await whoami(env, authorization);
  if (!user) return { status: 401, error: 'not signed in' };
  const check = await supabase(env, '/auth/v1/token?grant_type=password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: user.email, password: String(j.password ?? '') }) });
  return check.ok ? { body: JSON.stringify({ p_confirm: j.p_confirm }) } : { status: 403, error: 'password check failed' };
}
// Lost authenticator: a valid one-time recovery code removes the user's factors.
async function recoverMfa(env, origin, authorization, body) {
  const j = parseJson(body);
  if (!j) return fail(env, origin, 400, 'bad json');
  const user = await whoami(env, authorization);
  if (!user) return fail(env, origin, 401, 'not signed in');
  const used = await supabase(env, '/rest/v1/rpc/use_recovery_code', { method: 'POST', headers: { authorization, 'content-type': 'application/json', 'content-profile': 'api' }, body: JSON.stringify({ p_code: String(j.code ?? '') }) });
  if (!used.ok || (await used.json()) !== true) return fail(env, origin, 403, 'invalid code');
  const admin = { apikey: env.SERVICE_KEY, authorization: 'Bearer ' + env.SERVICE_KEY };
  for (const f of user.factors ?? []) await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users/${user.id}/factors/${f.id}`, { method: 'DELETE', headers: admin });
  return reply(env, origin, 200, { ok: true });
}
/** Maps an allowlisted /api path to its Supabase target, or returns a reason to refuse. */
function route(parts, method) {
  const [, kind, name] = parts;
  if (kind === 'auth') {
    const ok = AUTH_ALLOW.has(name) && parts.length <= 5 && parts.slice(2).every((p) => SEGMENT.test(p)) && (parts.length <= 3 || name === 'factors');
    return ok ? { bucket: STRICT_AUTH.has(name) ? 'strict' : 'auth', path: '/auth/v1/' + parts.slice(2).join('/') } : null;
  }
  if (kind === 'rpc') {
    const ok = RPC_ALLOW.has(name) && parts.length === 3 && method === 'POST';
    return ok ? { bucket: STRICT_RPC.has(name) ? 'strict' : 'rpc', path: '/rest/v1/rpc/' + name, rpc: name } : null;
  }
  if (kind === 'mfa' && name === 'recover' && parts.length === 3 && method === 'POST') return { bucket: 'strict', mfaRecover: true };
  return null;
}
export async function handle(req, env) {
  const url = new URL(req.url);
  const origin = req.headers.get('origin');
  const ip = req.headers.get('cf-connecting-ip') ?? 'local';
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(env, origin) });
  if (origin && origin !== env.ALLOWED_ORIGIN) return fail(env, origin, 403, 'origin not allowed');
  const parts = url.pathname.split('/').filter(Boolean); // api/auth/<x>, api/rpc/<fn> or api/mfa/recover
  const target = parts[0] === 'api' && parts.length >= 3 ? route(parts, req.method) : null;
  if (!target) return fail(env, origin, 404, 'not found');
  if (limited(ip, target.bucket)) return tooMany(env, origin);
  let body = await readBody(req);
  if (body === null) return fail(env, origin, 413, 'too large');
  const authorization = req.headers.get('authorization') ?? '';
  if (target.mfaRecover) return recoverMfa(env, origin, authorization, body);
  const headers = { authorization: authorization || 'Bearer ' + env.SUPABASE_ANON_KEY };
  if (target.rpc) { headers['accept-profile'] = 'api'; headers['content-profile'] = 'api'; }
  if (target.rpc === 'delete_my_account') {
    const checked = await deleteBody(env, authorization, body);
    if (checked.error) return fail(env, origin, checked.status, checked.error);
    body = checked.body;
  }
  if (body !== undefined) headers['content-type'] = 'application/json';
  const up = await supabase(env, target.path + (target.rpc ? '' : url.search), { method: req.method, headers, body, redirect: 'manual' });
  return new Response(up.body, { status: up.status, headers: safeHeaders(env, origin, up.headers.get('content-type') ?? 'application/json') });
}
export default { fetch: (req, env) => handle(req, env) };
