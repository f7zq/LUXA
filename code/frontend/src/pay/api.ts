// Payment client: every price, limit and switch comes from the server functions. The receipt goes through the
// thin /api/receipt route because the browser holds no Supabase key and never talks to storage directly.
import { ApiError, getSession, refresh, rpc } from '../auth/api';
import type { Plan, OrderStatus } from './format';

export type PayConfig = { enabled: boolean; wallet?: string; instructions?: string; support_contact?: string; review_hours?: string; keep_days?: string; plans?: Plan[] };
export type MyOrder = { id: string; ref_code: string; plan: string; amount: number; status: OrderStatus; ref: string | null; target: string | null; reject_reason: string | null; created_at: string; decided_at: string | null };
export type CreatedOrder = { order: string; ref: string; amount: number };

export const payConfig = () => rpc('payment_config') as Promise<PayConfig>;
export const myOrders = () => rpc('payment_my_orders') as Promise<MyOrder[]>;
export const createOrder = (plan: string, target: string | null, ref: string | null) =>
  rpc('payment_create_order', { p_plan: plan, p_target: target, p_ref: ref }) as Promise<CreatedOrder>;
export const cancelOrder = (id: string) => rpc('payment_cancel', { p_order: id }) as Promise<void>;

async function token(): Promise<string> {
  let s = getSession();
  if (!s) throw new ApiError(401, 'no_session', 'not signed in');
  if (s.expires_at - 30 < Date.now() / 1000) s = await refresh();
  if (!s) throw new ApiError(401, 'no_session', 'not signed in');
  return s.access_token;
}

// The order must exist before its receipt can be attached: create first, then upload, then show the done screen.
export async function uploadReceipt(order: string, file: File, ext: string): Promise<void> {
  const t = await token();
  const r = await fetch('/api/receipt?order=' + encodeURIComponent(order) + '&ext=' + encodeURIComponent(ext), {
    method: 'POST',
    headers: { authorization: 'Bearer ' + t, 'content-type': file.type },
    body: file,
    credentials: 'omit',
  });
  if (!r.ok) {
    const body = (await r.text()) || '{}';
    let reason = 'upload_failed';
    try { reason = (JSON.parse(body) as { error?: string }).error ?? reason; } catch { /* keep the default */ }
    throw new ApiError(r.status, reason, reason);
  }
}

// The owner route needs his token, so an <img src> cannot carry it: fetch the bytes and hand back an object URL.
// The caller revokes it when the viewer closes.
export async function receiptObjectUrl(order: string): Promise<string> {
  const t = await token();
  const r = await fetch('/api/receipt?order=' + encodeURIComponent(order), { headers: { authorization: 'Bearer ' + t }, credentials: 'omit' });
  if (!r.ok) throw new ApiError(r.status, 'receipt_failed', 'receipt_failed');
  return URL.createObjectURL(await r.blob());
}
