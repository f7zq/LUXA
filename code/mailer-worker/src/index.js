// Drains app.email_queue through Brevo's HTTP API. The queue functions it calls are granted to service_role only, so
// this Worker is the one caller that can read or close a queued message.
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });

async function rpc(env, fn, body) {
  const r = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_SERVICE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(fn + ' ' + r.status + ' ' + t.slice(0, 160));
  return t ? JSON.parse(t) : null;
}

async function run(env) {
  if (!env.BREVO_KEY) return { skipped: 'no_key' };
  const q = await rpc(env, 'mail_pending', { p_limit: 20 });
  const items = (q && q.items) || [];
  let sent = 0;
  let failed = 0;
  for (const it of items) {
    try {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': env.BREVO_KEY, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { email: env.SMTP_FROM || 'no-reply@luxa.academy', name: env.SMTP_NAME || 'LUXA' },
          to: [{ email: it.to }],
          subject: it.subject || 'LUXA',
          textContent: it.body || '',
        }),
      });
      if (!r.ok) throw new Error('brevo ' + r.status + ' ' + (await r.text()).slice(0, 160));
      await rpc(env, 'mail_done', { p_id: it.id, p_error: null });
      sent += 1;
    } catch (e) {
      failed += 1;
      await rpc(env, 'mail_done', { p_id: it.id, p_error: String((e && e.message) || e).slice(0, 200) }).catch(() => {});
    }
  }
  return { total: items.length, sent, failed };
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(run(env).catch(() => {}));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/run' && env.RUN_KEY && request.headers.get('x-run-key') === env.RUN_KEY) {
      try { return json(await run(env)); } catch (e) { return json({ error: String((e && e.message) || e) }, 500); }
    }
    return new Response('luxa-mailer', { status: 200 });
  },
};
