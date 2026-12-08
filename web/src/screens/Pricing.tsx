import { Link } from 'react-router-dom';
import { LegalLayout } from '../ui/LegalLayout';
import { BackLink } from '../ui/ScreenLinks';
import { useI18n } from '../i18n';
import { discountOf, monthsOf, priceText, usePrices, type PlanId } from '../lib/prices';
import { LIMIT_KEYS, useLimits } from '../lib/limits';

/* /pricing — the plans that live inside the account, in the open. A visitor compares them before signing up;
   the payment itself still happens inside the account, where the wallet number is served. */

type Plan = { id: PlanId; months: 'perMonth' | 'perTwoMonths' | 'perYear'; price: number | null; off: number | null };

/* The three terms, with the price the owner set for each. No number is written here: a term he has not priced
   yet shows without one. */
const TERMS: { id: PlanId; months: 'perMonth' | 'perTwoMonths' | 'perYear' }[] = [
  { id: 'm1', months: 'perMonth' },
  { id: 'm2', months: 'perTwoMonths' },
  { id: 'y1', months: 'perYear' },
];

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export function Pricing() {
  const { t } = useI18n();
  const p = t.pricingPage;
  const s = t.subscription;
  const [prices] = usePrices();
  const [limits] = useLimits();
  const PLANS: Plan[] = TERMS.map((x) => ({
    ...x,
    price: prices[x.id],
    off: discountOf(prices[x.id], prices.m1, monthsOf(x.id)),
  }));

  return (
    <LegalLayout>
      <BackLink to="/" />
      <h1 className="m-0 mt-3 text-hero font-bold">{p.title}</h1>
      <p className="mb-0 mt-3 max-w-[62ch] text-base2 leading-[1.95] text-ink2">{p.intro}</p>

      <h2 className="m-0 mt-8 text-base2 font-bold text-ink">{p.plansTitle}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {PLANS.map((plan) => (
          <div
            key={plan.id}
            className={'relative flex flex-col gap-1.5 rounded-[12px] border p-4 ' + (plan.id === 'y1' ? 'border-gold/60 bg-surface2' : 'border-line bg-surface2')}
          >
            <span className="flex items-baseline justify-between gap-2">
              <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{s[plan.months]}</b>
              <span className="flex items-baseline gap-1">
                {/* السعر من المالك وحده: مفيش رقم افتراضي، والفقرة الفاضية بتظهر «—» لحد ما يحدده */}
                <b className="font-en text-[calc(22px*var(--ui-scale,1))] font-bold leading-none text-ink">{plan.price === null ? '—' : priceText(plan.price)}</b>
                {plan.price === null ? null : <span className="text-[calc(11px*var(--ui-scale,1))] text-ink3">{s.currency}</span>}
              </span>
            </span>
            {plan.price === null ? (
              <span className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{s.priceUnset}</span>
            ) : plan.off === null ? null : (
              <span className="min-h-4 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">{fill(s.off, { n: plan.off })}</span>
            )}
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {LIMIT_KEYS.map((k) => (
                <li key={k} className="flex items-center justify-between gap-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8]">
                  <span className="text-ink3">{s.limitRows[k]}</span>
                  <b className="font-en text-ink2">{limits[plan.id][k] === null ? s.noLimit : String(limits[plan.id][k])}</b>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mb-0 mt-2.5 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink3">{s.pricesNote}</p>

      <h2 className="m-0 mt-8 text-base2 font-bold text-ink">{p.stepsTitle}</h2>
      <ol className="m-0 mt-3 list-none space-y-2.5 p-0">
        {p.steps.map((step, index) => (
          <li key={step} className="flex items-start gap-2.5 text-base2 leading-[1.9] text-ink2">
            <span className="mt-1 grid h-5 w-5 flex-none place-items-center rounded-full border border-line text-[calc(10px*var(--ui-scale,1))] font-bold text-ink3">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link
          to="/register"
          className="flex h-11 items-center justify-center rounded-[10px] bg-goldgrad px-6 text-[calc(13px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
        >
          {p.cta}
        </Link>
        <Link to="/login" className="text-[calc(12.5px*var(--ui-scale,1))] text-goldBright underline-offset-4 hover:underline">
          {p.signin}
        </Link>
      </div>
    </LegalLayout>
  );
}
