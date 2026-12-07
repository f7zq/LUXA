import { Link } from 'react-router-dom';
import { LegalLayout } from '../ui/LegalLayout';
import { BackLink } from '../ui/ScreenLinks';
import { useI18n } from '../i18n';

/* /pricing — the plans that live inside the account, in the open. A visitor compares them before signing up;
   the payment itself still happens inside the account, where the wallet number is served. */

type Plan = { id: string; months: 'perMonth' | 'perTwoMonths' | 'perYear'; price: number; off: number };

const PLANS: Plan[] = [
  { id: 'm1', months: 'perMonth', price: 150, off: 0 },
  { id: 'm2', months: 'perTwoMonths', price: 270, off: 10 },
  { id: 'y1', months: 'perYear', price: 1200, off: 33 },
];

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export function Pricing() {
  const { t } = useI18n();
  const p = t.pricingPage;
  const s = t.subscription;

  return (
    <LegalLayout>
      <BackLink to="/" />
      <h1 className="m-0 mt-3 text-hero font-bold">{p.title}</h1>
      <p className="mb-0 mt-3 max-w-[62ch] text-base2 leading-[1.95] text-ink2">{p.intro}</p>

      <h2 className="m-0 mt-8 text-base2 font-bold text-ink">{p.plansTitle}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {PLANS.map((plan) => {
          const best = plan.id === 'y1';
          return (
            <div
              key={plan.id}
              className={
                'relative flex flex-col gap-1.5 rounded-[12px] border p-4 ' +
                (best ? 'border-gold/60 bg-surface2' : 'border-line bg-surface2')
              }
            >
              {best ? (
                <span className="absolute -top-2 start-3 rounded-full bg-goldgrad px-2 py-0.5 text-[9px] font-bold text-goldInk">
                  {s.best}
                </span>
              ) : null}
              <b className="text-[12.5px] font-bold text-ink">{s[plan.months]}</b>
              <span className="flex items-baseline gap-1">
                <b className="font-en text-[24px] font-bold leading-none text-ink">{plan.price.toLocaleString('en-US')}</b>
                <span className="text-[11px] text-ink3">{s.currency}</span>
              </span>
              <span className="min-h-4 text-[10.5px] font-semibold text-goldBright">
                {plan.off ? fill(s.off, { n: plan.off }) : ''}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mb-0 mt-2.5 text-[11px] leading-[1.9] text-ink3">{s.pricesNote}</p>

      <h2 className="m-0 mt-8 text-base2 font-bold text-ink">{p.stepsTitle}</h2>
      <ol className="m-0 mt-3 list-none space-y-2.5 p-0">
        {p.steps.map((step, index) => (
          <li key={step} className="flex items-start gap-2.5 text-base2 leading-[1.9] text-ink2">
            <span className="mt-1 grid h-5 w-5 flex-none place-items-center rounded-full border border-line text-[10px] font-bold text-ink3">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link
          to="/register"
          className="flex h-11 items-center justify-center rounded-[10px] bg-goldgrad px-6 text-[13px] font-bold text-goldInk shadow-goldBtn"
        >
          {p.cta}
        </Link>
        <Link to="/login" className="text-[12.5px] text-goldBright underline-offset-4 hover:underline">
          {p.signin}
        </Link>
      </div>
    </LegalLayout>
  );
}
