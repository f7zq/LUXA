// Same-origin /api proxy (Pages Function): forwards to the Supabase project so keys never live in the browser bundle.
// The target and anon key come from environment variables (SUPABASE_URL, SUPABASE_ANON_KEY), set at deploy time only.
interface Env { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string }

// The limits that must count attempts, not successes. Each call is counted before it runs, in its own committed
// round trip, so a call that ends in an error (a wrong code, a bad reference, a name that is not there) still spent
// one of its allowance. Only these endpoints pay the extra call.
const ATTEMPT_LIMITS: Record<string, { scope: string; max: number }> = {
  'rpc/certificate_verify': { scope: 'verify', max: 20 },
  'rpc/payment_order_by_ref': { scope: 'pay_ref', max: 20 },
  'rpc/admin_find_user': { scope: 'find_user', max: 60 },
  'rpc/register_device': { scope: 'register_device', max: 10 },
};

// A banned address is stopped before any write reaches the database. The answer is cached per isolate for a minute, so a
// busy visitor costs one extra round trip a minute, not one per request. A check that cannot answer never blocks a write.
const banCache = new Map<string, { until: number; banned: boolean }>();
async function bannedVisitor(ip: string, env: Env): Promise<boolean> {
  const hit = banCache.get(ip);
  const now = Date.now();
  if (hit && hit.until > now) return hit.banned;
  let banned = false;
  try {
    const r = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/ip_ban_hit', {
      method: 'POST',
      headers: { apikey: env.SUPABASE_ANON_KEY as string, 'content-type': 'application/json' },
      body: JSON.stringify({ p_ip: ip }),
    });
    if (r.ok) banned = (await r.json()) === true;
  } catch { /* the check could not answer: the write goes on */ }
  if (banCache.size > 500) banCache.clear();
  banCache.set(ip, { until: now + 60000, banned });
  return banned;
}

/** The visitor, reduced to a short hash: the certificate counter keys on it so nobody can lock a member's page. */
async function visitorHash(request: Request): Promise<string> {
  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for') ?? '';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(buf).slice(0, 8)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return new Response(JSON.stringify({ error: 'api_not_configured' }), { status: 503, headers: { 'content-type': 'application/json' } });
  }
  const inUrl = new URL(request.url);
  const path = inUrl.pathname.replace(/^\/api\//, '');
  const base = path.startsWith('rpc/') ? '/rest/v1/' : '/auth/v1/';
  const out = new URL(base + path.replace(/^rpc\//, 'rpc/').replace(/^auth\//, '') + inUrl.search, env.SUPABASE_URL);
  const headers = new Headers(request.headers);
  headers.set('apikey', env.SUPABASE_ANON_KEY);
  headers.delete('host');
  headers.delete('cookie');
  let body: BodyInit | null = request.body;

  // writes only: a read from a banned address is harmless, and a ban must not turn the site into a wall for everyone
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const realIp = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for') ?? '';
    if (realIp && (await bannedVisitor(realIp.split(',')[0].trim(), env))) {
      return new Response(JSON.stringify({ code: 'ip_banned', message: 'blocked' }), { status: 403, headers: { 'content-type': 'application/json' } });
    }
  }

  const limit = ATTEMPT_LIMITS[path];
  if (limit && request.method === 'POST') {
    const ip = await visitorHash(request);
    let blocked = false;
    try {
      const pre = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/rate_hit', {
        method: 'POST',
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          'content-type': 'application/json',
          ...(headers.get('authorization') ? { authorization: headers.get('authorization') as string } : {}),
        },
        body: JSON.stringify({ p_scope: limit.scope, p_max: limit.max, p_ip: ip }),
      });
      if (pre.ok) blocked = !!(await pre.json() as { blocked?: boolean })?.blocked;
    } catch { /* a pre-check that cannot answer never blocks a working page */ }
    if (blocked) {
      return new Response(JSON.stringify({ code: 'rate_limited', message: 'too many requests' }), { status: 429, headers: { 'content-type': 'application/json' } });
    }
    if (path === 'rpc/certificate_verify') {
      // hand the counter the visitor, so a member's certificate page cannot be closed by someone else's attempts
      const raw = await request.text();
      try {
        const o = JSON.parse(raw) as Record<string, unknown>;
        o.p_ip = ip;
        body = JSON.stringify(o);
        headers.delete('content-length');
      } catch { body = raw; }
    }
  }

  const resp = await fetch(out.toString(), { method: request.method, headers, body, redirect: 'manual' });
  // A limit hit is not a broken server: PostgREST answers a rate-limit exception with 500, which made the browser
  // log "failed" on pages that were working fine. It leaves here as 429 with a reason the pages already understand.
  if (resp.status === 500 && (resp.headers.get('content-type') ?? '').includes('json')) {
    const text = await resp.text();
    if (text.includes('54000') || text.includes('too many requests') || text.includes('too many checks')) {
      return new Response(JSON.stringify({ code: 'rate_limited', message: 'too many requests' }), { status: 429, headers: { 'content-type': 'application/json' } });
    }
    return new Response(text, { status: 500, headers: { 'content-type': 'application/json' } });
  }
  const outHeaders = new Headers(resp.headers);
  outHeaders.delete('set-cookie');
  return new Response(resp.body, { status: resp.status, headers: outHeaders });
};
