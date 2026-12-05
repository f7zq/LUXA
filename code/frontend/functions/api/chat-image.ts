// Chat image route. Two thin calls, both on the caller's own token (no service key anywhere):
//   POST /api/chat-image?room=<room>&ext=jpg|png|webp[&cap=<caption>]  -> staff only: upload into the private bucket, then post the message
//   GET  /api/chat-image?msg=<id>                                      -> ask the server whether this reader may open that room, then return the bytes
// The bucket policies and the server functions (137) decide who may write and read; type and size are checked here too,
// because the browser check is only a courtesy.

interface Env { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string }

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const ROOM = /^(public|announce|dm:[0-9]{1,18})$/;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/** Read an upload incrementally so an omitted or false Content-Length cannot force an unbounded allocation. */
async function readLimited(request: Request, maxBytes: number): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

/** Check the file signature, not the browser-supplied MIME header alone. */
function imageMatches(bytes: Uint8Array, mime: string): boolean {
  if (mime === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === 'image/png') return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  if (mime === 'image/webp') return bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP';
  return false;
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  const base = env.SUPABASE_URL;
  const key = env.SUPABASE_ANON_KEY;
  if (!base || !key) return json(503, { error: 'api_not_configured' });
  const auth = request.headers.get('authorization') ?? '';
  if (!/^Bearer \S+$/.test(auth)) return json(401, { error: 'no_session' });
  const url = new URL(request.url);

  const who = await fetch(base + '/auth/v1/user', { headers: { authorization: auth, apikey: key } });
  if (!who.ok) return json(401, { error: 'no_session' });
  const user = (await who.json()) as { id?: string };
  if (!user.id) return json(401, { error: 'no_session' });

  const rpc = (name: string, body: unknown) =>
    fetch(base + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { authorization: auth, apikey: key, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  if (request.method === 'POST') {
    const room = url.searchParams.get('room') ?? '';
    if (!ROOM.test(room)) return json(400, { error: 'bad_room' });
    const type = request.headers.get('content-type') ?? '';
    if (!(type in TYPES)) return json(415, { error: 'bad_type' });
    const declared = Number(request.headers.get('content-length') ?? '0');
    if (Number.isFinite(declared) && declared > MAX_BYTES) return json(413, { error: 'too_big' });
    let bytes: Uint8Array | null;
    try { bytes = await readLimited(request, MAX_BYTES); } catch { return json(400, { error: 'bad_upload' }); }
    if (bytes === null) return json(413, { error: 'too_big' });
    if (bytes.byteLength === 0) return json(400, { error: 'empty' });
    if (!imageMatches(bytes, type)) return json(415, { error: 'bad_image_signature' });
    const caption = (url.searchParams.get('cap') ?? '').slice(0, 200);

    const path = user.id + '/' + crypto.randomUUID() + '.' + TYPES[type];
    const reserved = await rpc('resource_upload_reserve', { p_kind: 'chat_image', p_size: bytes.byteLength, p_object_path: path });
    if (!reserved.ok) return json(503, { error: 'resource_check_failed' });
    const resource = await reserved.json() as { allowed: boolean; reason?: string; reservation?: string };
    if (!resource.allowed || !resource.reservation) {
      const status = resource.reason === 'quota' ? 507 : resource.reason === 'too_big' ? 413 : resource.reason === 'usage_unavailable' ? 503 : 403;
      return json(status, { error: resource.reason ?? 'upload_disabled' });
    }
    const finishReservation = () => rpc('resource_upload_finish', { p_reservation: resource.reservation }).catch(() => null);
    const put = await fetch(base + '/storage/v1/object/chat-images/' + path, {
      method: 'POST',
      headers: { authorization: auth, apikey: key, 'content-type': type },
      body: bytes,
    });
    if (!put.ok) { await finishReservation(); return json(put.status === 403 ? 403 : 502, { error: 'upload_failed' }); }
    const sent = await rpc('chat_image_send', { p_room: room, p_path: path, p_caption: caption });
    await finishReservation();
    if (!sent.ok) return json(sent.status === 403 ? 403 : 400, { error: 'not_sent' });
    return json(200, { ok: true });
  }

  if (request.method === 'GET') {
    const msg = Number(url.searchParams.get('msg') ?? '');
    if (!Number.isSafeInteger(msg) || msg <= 0) return json(400, { error: 'bad_message' });
    const opened = await rpc('chat_image_open', { p_msg: msg });
    if (!opened.ok) return json(opened.status === 403 ? 403 : 404, { error: 'no_image' });
    const path = String(await opened.json());
    if (!path) return json(404, { error: 'no_image' });
    const obj = await fetch(base + '/storage/v1/object/chat-images/' + path, { headers: { authorization: auth, apikey: key } });
    if (!obj.ok) return json(404, { error: 'no_image' });
    return new Response(obj.body, {
      status: 200,
      headers: {
        'content-type': obj.headers.get('content-type') ?? 'application/octet-stream',
        'cache-control': 'private, max-age=300',
        'content-disposition': 'inline',
        'x-content-type-options': 'nosniff',
      },
    });
  }

  return json(405, { error: 'method' });
};
