import { Link } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';

/* 52 · 53 — /subscription/done. تأكيد إن الطلب وصل، ورقم الطلب اللي بيتابع بيه الحالة. */

const ORDER_ID = 'LX-2401-8842';

export function SubscriptionDone() {
  const { t } = useI18n();
  const d = t.subscriptionDone;

  const { s } = useStore();
  const order = s.orders[0];
  /* The amount on this page is the one recorded with the request. With no request recorded there is no amount to
     show, so the row is left out rather than filled with a number the owner never set. */
  const rows = [
    { label: d.planLabel, value: order?.term ?? t.subscription.perYear },
    ...(order ? [{ label: d.amountLabel, value: order.total }] : []),
  ];

  return (
    <Shell path="/subscription/done">
      <div className="flex flex-col gap-3">
        <section className="card flex flex-col items-center gap-2 p-5">
          <span className="grid h-12 w-12 place-items-center rounded-[13px] border border-line bg-surface2 text-ink">
            <Icon name="check" size={20} />
          </span>
          <h1 className="m-0 text-center text-[17px] font-bold text-ink">{d.title}</h1>
          <span className="text-center text-[10.5px] leading-[1.7] text-ink3">{d.sub}</span>

          <div className="mt-1 w-full rounded-[10px] border border-line bg-surface2 px-3 py-3 text-center">
            <span className="block text-[9.5px] leading-[1.7] text-ink3">{d.orderNoLabel}</span>
            <b dir="ltr" className="mt-1 block font-mono text-[15px] font-bold tracking-[0.06em] text-ink">
              {order?.id ?? ORDER_ID}
            </b>
          </div>

          <div className="mt-1 flex w-full flex-col">
            {rows.map((r) => (
              <div key={r.label} className="flex items-center justify-between border-b border-line py-2.5 last:border-b-0">
                <span className="text-[10.5px] text-ink3">{r.label}</span>
                <b className="text-[11.5px] font-bold text-ink">{r.value}</b>
              </div>
            ))}
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[10.5px] text-ink3">{d.statusLabel}</span>
              <span className="rounded-full border border-line px-2.5 py-1 text-[9.5px] font-semibold text-ink3">
                {d.statusValue}
              </span>
            </div>
          </div>
        </section>

        <p className="m-0 rounded-[10px] border border-line bg-surface px-3.5 py-3 text-[10px] leading-[1.8] text-ink3">
          {d.note}
        </p>

        <section className="card flex flex-col gap-2 p-3.5">
          <b className="text-[12.5px] font-bold text-ink">{d.moreTitle}</b>
          <span className="text-[10px] leading-[1.8] text-ink3">{d.moreBody}</span>
          <Link
            to="/orders"
            className="mt-1 grid min-h-11 place-items-center rounded-[10px] bg-goldgrad px-4 text-[11.5px] font-bold text-goldInk"
          >
            {d.openOrders}
          </Link>
          <Link
            to="/"
            className="grid min-h-11 place-items-center rounded-[10px] border border-line bg-surface px-4 text-[11.5px] font-bold text-ink"
          >
            {d.home}
          </Link>
        </section>
      </div>
    </Shell>
  );
}
