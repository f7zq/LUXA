import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { priceText, usePrices } from '../lib/prices';

/* The age lock. An account whose birth date says under 18 stays shut until the paid kids plan is on, so this
   screen is the only thing that opens; every other address sends the reader back here. */
export function KidsLock() {
  const { t } = useI18n();
  const d = t.kidsLock;
  const { s } = useStore();
  const [prices] = usePrices();
  const kids = prices.kids;
  const go = useNavigate();
  const waiting = s.orders.some((o) => o.status === 'review');
  /* The 72-hour deletion is a rule for accounts made from now on: an older account that turns out to be under 18
     keeps its place, so it never shows the deadline. */
  const fresh = (() => {
    const at = s.account?.createdAt;
    if (!at) return false;
    return Date.now() - new Date(at).getTime() < 72 * 60 * 60 * 1000;
  })();

  /* The lock sits on top of the page rather than replacing it, so the page behind stays visible through the
     veil and the page underneath cannot be scrolled while it is up. */
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-bg/45 backdrop-blur-[3px]">
      <div className="mx-auto flex min-h-full w-full max-w-[560px] flex-col justify-center px-5 py-8">
        <div className="flex flex-col gap-4 rounded-[18px] border border-line bg-surface/85 p-5 shadow-pop backdrop-blur-md lg:p-6">
          <span className="grid h-11 w-11 place-items-center rounded-full border border-gold/40 bg-gold/[0.08] text-goldBright">
            <Icon name="key" size={20} />
          </span>

          <h1 className="m-0 text-title font-bold text-ink">{d.title}</h1>
          <p className="m-0 text-base2 leading-[1.95] text-ink2">{d.lead}</p>

          <div className="rounded-[12px] border border-gold/50 bg-surface2 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <b className="text-[calc(13px*var(--ui-scale,1))] font-bold text-ink">{d.planName}</b>
              <span className="flex items-baseline gap-1">
                {kids === null ? null : (
                  <>
                    <b className="font-en text-[calc(24px*var(--ui-scale,1))] font-bold leading-none text-ink">{priceText(kids)}</b>
                    <span className="text-[calc(11px*var(--ui-scale,1))] text-ink3">{t.subscription.currency}</span>
                  </>
                )}
                <span className="text-[calc(11px*var(--ui-scale,1))] text-ink3">· {d.per}</span>
              </span>
            </div>
            <ul className="m-0 mt-3 list-none space-y-1.5 p-0">
              {d.rows.map((row) => (
                <li key={row} className="flex items-start gap-2 text-[calc(12px*var(--ui-scale,1))] leading-[1.85] text-ink2">
                  <span className="mt-[3px] text-goldBright">
                    <Icon name="check" size={12} />
                  </span>
                  <span>{row}</span>
                </li>
              ))}
            </ul>
          </div>

          {waiting ? (
            <p className="m-0 rounded-[10px] border border-line bg-surface2 px-3.5 py-3 text-[calc(12px*var(--ui-scale,1))] leading-[1.85] text-ink2">
              {d.review}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => go('/subscription?tier=teen')}
              className="flex h-12 items-center justify-center rounded-[10px] bg-goldgrad text-[calc(13.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
            >
              {d.cta}
            </button>
          )}

          {fresh ? (
            <p className="m-0 flex items-start gap-2 rounded-[10px] border border-gold/45 bg-gold/[0.07] px-3.5 py-2.5 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">
              <span className="mt-[3px] flex-none text-goldBright">
                <Icon name="flag" size={13} />
              </span>
              <span>{d.deleteWarning}</span>
            </p>
          ) : null}

          <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.consent}</p>

        </div>
      </div>
    </div>
  );
}
