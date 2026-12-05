// Pure helpers for the payment screens: grouping, formatting, status mapping, receipt checks, support link.
// No React, no fetch, no device clock: everything here is a pure function of its arguments so
// tests/pay-core.mjs can pin it down without a browser.

export type Plan = { code: string; name: string; name_en?: string | null; months: number; price: number; segment: 'adult' | 'under18' | 'family' };
export type OrderStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';
export type Segment = Plan['segment'];

const SEGMENT_ORDER: Segment[] = ['adult', 'under18', 'family'];

// Plans keep the server's order inside each group. The server already orders by segment then months, so the
// only thing added here is the group split and a stable group order.
export function planGroups(plans: Plan[]): { segment: Segment; plans: Plan[] }[] {
  const out: { segment: Segment; plans: Plan[] }[] = [];
  for (const seg of SEGMENT_ORDER) {
    const mine = plans.filter((p) => p.segment === seg);
    if (mine.length) out.push({ segment: seg, plans: mine });
  }
  return out;
}

// Latin digits with a thousands separator, same as the rest of the app. The unit word comes from the dictionary.
export function formatEgp(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return '0';
  const n = Math.round(amount);
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function monthsLabel(months: number, t: (k: string) => string): string {
  if (months === 1) return t('payMonth1');
  if (months === 2) return t('payMonth2');
  if (months === 12) return t('payMonth12');
  return String(months);
}

// The wallet is shown masked until the customer asks for it: only the first two digits stay readable,
// grouped 4-3-4 the way the mockup shows it (01.. ... ....).
export function maskWallet(wallet: string): string {
  const digits = wallet.replace(/\s+/g, '');
  if (digits.length < 6) return '\u2022'.repeat(Math.max(digits.length, 4));
  const head = digits.slice(0, 2) + '\u2022'.repeat(2);
  const mid = '\u2022'.repeat(3);
  const tail = '\u2022'.repeat(Math.max(digits.length - 7, 2));
  return head + ' ' + mid + ' ' + tail;
}

export type StatusMeta = { tone: 'wait' | 'ok' | 'bad' | 'off'; canCancel: boolean; canUpload: boolean; canAskHelp: boolean };

export function statusMeta(status: OrderStatus): StatusMeta {
  switch (status) {
    case 'pending': return { tone: 'wait', canCancel: true, canUpload: true, canAskHelp: true };
    case 'confirmed': return { tone: 'ok', canCancel: false, canUpload: false, canAskHelp: false };
    case 'rejected': return { tone: 'bad', canCancel: false, canUpload: false, canAskHelp: true };
    case 'cancelled': return { tone: 'off', canCancel: false, canUpload: false, canAskHelp: false };
  }
}

export const RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;

export type FileCheck = { ok: boolean; ext?: 'jpg' | 'png' | 'webp'; error?: 'type' | 'size' | 'empty' };

// The browser check is a courtesy. The route and the bucket enforce the same limits again on the server.
export function receiptCheck(file: { type: string; size: number } | null): FileCheck {
  if (!file) return { ok: false, error: 'empty' };
  if (file.size <= 0) return { ok: false, error: 'empty' };
  if (file.size > RECEIPT_MAX_BYTES) return { ok: false, error: 'size' };
  const ext = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : null;
  if (!ext) return { ok: false, error: 'type' };
  return { ok: true, ext };
}

export function cleanRef(ref: string): string {
  return ref.trim().toUpperCase().replace(/\s+/g, '-').slice(0, 40);
}

export type HelpLink = { kind: 'wa' | 'tg'; href: string } | null;

// "I paid and it did not activate": a ready message with the order details, opened in the owner's support channel.
// The channel value is whatever the owner saved in settings. Nothing is invented when it is empty or unusable.
export function helpLink(contact: string, order: { ref_code: string; amount: number; plan_name: string }, text: (v: { ref: string; amount: string; plan: string }) => string): HelpLink {
  const c = contact.trim();
  if (!c) return null;
  const msg = text({ ref: order.ref_code, amount: formatEgp(order.amount), plan: order.plan_name });
  const enc = encodeURIComponent(msg);
  if (/^https?:\/\/(www\.)?(wa\.me|api\.whatsapp\.com)\//i.test(c) || /^\+?\d{8,15}$/.test(c)) {
    const digits = c.replace(/\D/g, '');
    if (digits.length < 8) return null;
    return { kind: 'wa', href: 'https://wa.me/' + digits + '?text=' + enc };
  }
  if (/^https?:\/\/(www\.)?t\.me\//i.test(c) || /^@[A-Za-z0-9_]{4,32}$/.test(c)) {
    const handle = c.replace(/^.*t\.me\//i, '').replace(/^@/, '');
    if (!/^[A-Za-z0-9_]{4,32}$/.test(handle)) return null;
    return { kind: 'tg', href: 'https://t.me/' + handle + '?text=' + enc };
  }
  return null;
}

// One pending order per account is a database rule. When the customer tries a second one the server refuses;
// this turns that refusal into the sentence the screen shows instead of a raw error.
export function pendingConflict(existing: { ref_code: string } | null): string | null {
  return existing ? existing.ref_code : null;
}

// How a plan is named where it stands alone (orders, confirmation, owner queue): the server's name in the
// interface language, then the duration, because the duration is no longer part of the name.
export function planTitle(plan: { name: string; name_en?: string | null; months: number }, lang: string, t: (k: string) => string): string {
  const name = lang === 'en' ? plan.name_en || plan.name : plan.name;
  return name + ' · ' + monthsLabel(plan.months, t);
}

// The row label inside a group. The group heading already says who the plans are for, so a row carries only
// what differs: the discount tier for under-18 plans, and the duration.
export function shortPlanLabel(plan: Plan, t: (k: string) => string, months: string): string {
  const pct = plan.segment === 'under18' ? /(\d{2})\s*%/.exec(plan.name)?.[1] ?? '' : '';
  const tier = pct ? t(pct === '70' ? 'payDiscountUpTo' : 'payDiscount').replace('{pct}', pct) : '';
  return tier ? tier + ' · ' + months : months;
}
