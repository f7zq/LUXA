import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Toast } from '../ui/Toast';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { SettingsTabs } from '../ui/ScreenLinks';

/* 54 · 55 — /orders. كل طلب بحالته ورقمه. البحث بيرشّح بالرقم فعلًا، والإلغاء بيغيّر الحالة.
   الأرقام والتواريخ بيانات، مش نصوص مترجمة. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

type Status = 'review' | 'active' | 'rejected' | 'canceled';
type Order = { id: string; plan: string; amount: number; sent: string; status: Status; endsAt?: string; reason?: boolean };

const SEED: Order[] = [
  { id: 'LX-2401-8842', plan: 'perYear', amount: 1200, sent: '2026-12-06T12:22:00', status: 'review' },
  { id: 'LX-2312-7719', plan: 'perYear', amount: 1200, sent: '2026-11-24T09:40:00', status: 'active', endsAt: '2027-01-18T00:00:00' },
  { id: 'LX-2310-5521', plan: 'perTwoMonths', amount: 270, sent: '2026-11-15T18:05:00', status: 'rejected', reason: true },
];

export function Orders() {
  const { t, lang } = useI18n();
  const d = t.orders;
  const go = useNavigate();
  const [orders, setOrders] = useState(SEED);
  const { s, setOrderStatus } = useStore();
  /* A request made on the subscription screen is the first row here, with the state the review leaves it in. */
  const mine: Order[] = s.orders.map((o) => ({
    id: o.id,
    plan: o.term,
    amount: o.amount,
    sent: o.at,
    status: o.status === 'paid' ? 'active' : o.status === 'canceled' ? 'canceled' : 'review',
  }));
  const all = [...mine, ...orders];
  const [q, setQ] = useState('');
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };

  const when = (iso: string) =>
    new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  const day = (iso: string) => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));

  const statusText: Record<Status, string> = {
    review: d.status_review,
    active: d.status_active,
    rejected: d.status_rejected,
    canceled: d.status_canceled,
  };

  const term = q.trim().toLowerCase();
  const shown = all.filter((o) => o.id.toLowerCase().includes(term));

  const cancel = (id: string) => {
    if (s.orders.some((o) => o.id === id)) setOrderStatus(id, 'canceled');
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: 'canceled' } : o)));
    say(d.canceledToast);
  };

  const pill = (s: Status) =>
    s === 'active' ? 'border-gold/50 text-goldBright' : s === 'rejected' ? 'border-line text-ink3/70' : s === 'canceled' ? 'border-line text-ink3' : 'border-line text-ink3';

  return (
    <Shell path="/orders" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.sub}</p>

        <SettingsTabs path="/orders" />

        <div className="flex items-center gap-2">
          <span className="grid min-h-10 flex-none place-items-center rounded-[9px] border border-gold/50 px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright">
            {d.searchBtn}
          </span>
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={d.searchPlaceholder}
            aria-label={d.searchPlaceholder}
            className="h-10 min-w-0 flex-1 rounded-[9px] border border-line bg-surface2 px-3 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3/70 focus:border-gold/60"
          />
        </div>

        {shown.length === 0 ? (
          <p className="m-0 rounded-[10px] border border-line bg-surface px-3.5 py-4 text-center text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
            {d.empty}
          </p>
        ) : null}

        {shown.map((o) => (
          <section key={o.id} className="card flex flex-col gap-2 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <span className={'flex-none rounded-full border px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' + pill(o.status)}>
                {statusText[o.status]}
              </span>
              <div className="min-w-0 flex-1 text-end">
                <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{(t.subscription as unknown as Record<string, string>)[o.plan] ?? o.plan}</b>
                <span dir="ltr" className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] text-ink3">
                  {fill(d.sentLabel, { date: when(o.sent) })} · {o.id}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-line pt-2">
              {o.endsAt ? <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{fill(d.endsLabel, { date: day(o.endsAt) })}</span> : null}
              <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">
                {o.amount.toLocaleString('en-US')} {t.subscription.currency}
              </b>
            </div>

            {o.status === 'rejected' && o.reason ? (
              <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{fill(d.reasonLabel, { reason: d.reasonMismatch })}</span>
            ) : null}

            {o.status === 'review' ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => cancel(o.id)}
                  className="min-h-10 flex-1 rounded-[9px] border border-line bg-surface px-3 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-ink"
                >
                  {d.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => say(d.paidToast)}
                  className="min-h-10 flex-1 rounded-[9px] border border-line bg-surface px-3 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-ink"
                >
                  {d.paidNoActivation}
                </button>
              </div>
            ) : null}

            {o.status === 'rejected' ? (
              <button
                type="button"
                onClick={() => go('/subscription')}
                className="min-h-10 w-full rounded-[9px] border border-line bg-surface px-3 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-ink"
              >
                {d.newOrder}
              </button>
            ) : null}
          </section>
        ))}

        <span className="pb-1 text-center text-[calc(9.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.footnote}</span>
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
