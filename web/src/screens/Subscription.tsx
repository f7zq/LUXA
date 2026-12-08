import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { useI18n } from '../i18n';
import { isEgyptVisitor } from '../lib/egypt';
import { useStore } from '../store';
import { KIDS_TIER } from '../lib/kidsPlan';
import { discountOf, monthsOf, priceText, usePrices, type PlanId } from '../lib/prices';
import { FREE_LIMITS, LIMIT_KEYS, useLimits } from '../lib/limits';
import { SettingsTabs } from '../ui/ScreenLinks';

/* 50 · 51 — /subscription. اختيار الباقة، رقم المحفظة، وإثبات التحويل.
   الأسعار أرقام بيانات مش نصوص مترجمة. الزرار الذهبي الوحيد في الشاشة هو "أرسل الطلب". */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

const WALLET = '0100 0000 0000';

type Plan = { id: PlanId; months: 'perMonth' | 'perTwoMonths' | 'perYear'; price: number | null; off: number | null };

/* The three terms, with the price the owner set for each. No number is written here: a term he has not priced
   yet shows without one and cannot be ordered until he sets it. */
const TERMS: { id: PlanId; months: 'perMonth' | 'perTwoMonths' | 'perYear' }[] = [
  { id: 'm1', months: 'perMonth' },
  { id: 'm2', months: 'perTwoMonths' },
  { id: 'y1', months: 'perYear' },
];

const TIERS = ['tierAdult', 'tierTeen', 'tierFamily'] as const;

export function Subscription() {
  const { t } = useI18n();
  const d = t.subscription;
  const go = useNavigate();
  const [egypt] = useState(isEgyptVisitor);
  /* The age lock sends an under-18 account here with ?tier=teen, so the kids tier is already chosen. */
  const [params] = useSearchParams();
  const [tier, setTier] = useState<(typeof TIERS)[number]>(params.get('tier') === KIDS_TIER ? 'tierTeen' : 'tierAdult');
  const [plan, setPlan] = useState(params.get('tier') === KIDS_TIER ? 'm1' : 'y1');
  const [prices] = usePrices();
  const [limits] = useLimits();
  const PLANS: Plan[] = TERMS.map((x) => ({
    ...x,
    price: prices[x.id],
    off: discountOf(prices[x.id], prices.m1, monthsOf(x.id)),
  }));
  const [proof, setProof] = useState('');
  const [ref, setRef] = useState('');
  const [toast, setToast] = useState('');
  const { s: state, choosePlan, setPlan: applyPlan, setParentCode } = useStore();
  const [parentDraft, setParentDraft] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };

  const ready = proof.length > 0 || ref.trim().length > 0;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(WALLET.replace(/\s/g, ''));
      say(d.copied);
    } catch {
      say(d.copied);
    }
  };

  /* The request is recorded before the confirmation screen draws it: the plan, the term and the amount the
     reader just picked are the order, and /orders picks it up from the same place. */
  const submit = () => {
    if (!egypt) {
      go('/subscription/done');
      return;
    }
    if (!ready) {
      say(d.needProof);
      return;
    }
    const chosen = PLANS.find((x) => x.id === plan) ?? PLANS[PLANS.length - 1];
    if (chosen.price === null) {
      say(d.priceUnset);
      return;
    }
    choosePlan(d[chosen.months], priceText(chosen.price) + ' ' + d.currency, chosen.price);
    go('/subscription/done');
  };

  const cell = (id: PlanId | 'free', k: (typeof LIMIT_KEYS)[number]) => {
    if (id === 'free') {
      const v = FREE_LIMITS[k];
      return v === 'firstUnit' ? d.firstUnit : String(v);
    }
    const v = limits[id][k];
    return v === null ? d.noLimit : String(v);
  };

  return (
    <Shell path="/subscription" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{egypt ? d.sub : d.subPlain}</p>

        <SettingsTabs path="/subscription" />

        <section className="card flex flex-col gap-2.5 p-3.5">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 flex-none place-items-center rounded-[7px] border border-line text-[calc(10px*var(--ui-scale,1))] font-bold text-ink3">
              1
            </span>
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.step1}</b>
          </div>

          <div className="flex gap-1 rounded-[9px] border border-line bg-surface2 p-1">
            {TIERS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTier(k)}
                /* The chosen tier is drawn in gold; the same choice is told to a screen reader, which cannot see the
                   colour. The plan cards below carry aria-pressed for the same reason. */
                aria-pressed={tier === k}
                className={
                  'min-h-8 flex-1 rounded-[7px] px-2 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                  (tier === k ? 'bg-surface text-goldBright' : 'text-ink3')
                }
              >
                {d[k]}
              </button>
            ))}
          </div>

          {/* Three cards side by side, so the plans are compared at a glance instead of read as a list of rows. */}
          <div className="grid gap-4 sm:grid-cols-3 sm:gap-2.5">
            {PLANS.map((p) => {
              const on = plan === p.id;
              const best = p.id === 'y1';
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlan(p.id)}
                  aria-pressed={on}
                  className={
                    'relative flex flex-col gap-1.5 rounded-[12px] border p-3 text-start ' +
                    (on ? 'border-gold bg-gold/[0.07]' : best ? 'border-gold/45 bg-surface2' : 'border-line bg-surface2')
                  }
                >
                  {best ? (
                    <span className="absolute -top-2 start-3 rounded-full bg-goldgrad px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-bold text-goldInk">
                      {d.best}
                    </span>
                  ) : null}
                  <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{d[p.months]}</b>
                  {p.price === null ? null : (
                    <span className="flex items-baseline gap-1">
                      <b className="font-en text-[calc(19px*var(--ui-scale,1))] font-bold leading-none text-ink">{priceText(p.price)}</b>
                      <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.currency}</span>
                    </span>
                  )}
                  {p.off === null ? null : (
                    <span className="min-h-4 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright">{fill(d.off, { n: p.off })}</span>
                  )}
                  <span
                    className={
                      'mt-0.5 h-8 rounded-[8px] text-center text-[calc(11px*var(--ui-scale,1))] font-bold leading-8 ' +
                      (on ? 'bg-goldgrad text-goldInk' : 'border border-line text-ink2')
                    }
                  >
                    {on ? d.chosen : d.choose}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{d.pricesNote}</span>
        </section>

        <section className="card flex flex-col gap-2 p-3.5">
          <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{d.limitsTitle}</b>
          <div className="-mx-1 hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[520px] border-collapse">
              <thead>
                <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                  <th className="p-1.5 text-start font-semibold">{d.limitsRow}</th>
                  <th className="p-1.5 text-start font-semibold">{d.freePlan}</th>
                  <th className="p-1.5 text-start font-semibold">{d.perMonth}</th>
                  <th className="p-1.5 text-start font-semibold">{d.perTwoMonths}</th>
                  <th className="p-1.5 text-start font-semibold">{d.perYear}</th>
                  <th className="p-1.5 text-start font-semibold">{d.kidsPlan}</th>
                </tr>
              </thead>
              <tbody>
                {LIMIT_KEYS.map((k) => (
                  <tr key={k} className="border-b border-line last:border-0">
                    <td className="whitespace-nowrap p-1.5 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.limitRows[k]}</td>
                    {(['free', 'm1', 'm2', 'y1', 'kids'] as const).map((id) => (
                      <td key={id} className="whitespace-nowrap p-1.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">
                        {cell(id, k)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-2 sm:hidden">
            {LIMIT_KEYS.map((k) => (
              <div key={k} className="rounded-[10px] border border-line bg-surface2 p-2.5">
                <b className="text-[calc(11px*var(--ui-scale,1))] font-bold text-ink2">{d.limitRows[k]}</b>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(['free', 'm1', 'm2', 'y1', 'kids'] as const).map((id) => (
                    <span key={id} className="rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                      {id === 'free' ? d.freePlan : id === 'kids' ? d.kidsPlan : d[id === 'm1' ? 'perMonth' : id === 'm2' ? 'perTwoMonths' : 'perYear']}
                      <span className="mx-1 text-line">|</span>
                      <b className="font-semibold text-ink2">{cell(id, k)}</b>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <span className="text-[calc(9.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.kidsLimits}</span>
          <span className="text-[calc(9.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.limitsServer}</span>
        </section>

        {egypt ? (
        <section className="card flex flex-col gap-2.5 p-3.5">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 flex-none place-items-center rounded-[7px] border border-line text-[calc(10px*var(--ui-scale,1))] font-bold text-ink3">
              2
            </span>
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.step2}</b>
          </div>
          <div className="flex items-center gap-2 rounded-[9px] border border-line bg-surface2 px-3 py-2.5">
            <span className="text-ink3">
              <Icon name="device" size={14} />
            </span>
            <span dir="ltr" className="flex-1 text-[calc(12px*var(--ui-scale,1))] font-semibold tracking-[0.08em] text-ink">
              {WALLET}
            </span>
          </div>
          <button
            type="button"
            onClick={copy}
            className="min-h-10 rounded-[9px] border border-line bg-surface px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-ink"
          >
            {d.copy}
          </button>
          <span className="text-[calc(9.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.walletHint}</span>
        </section>
        ) : (
          <p className="m-0 rounded-[10px] border border-line bg-surface px-3.5 py-3 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">
            {d.notEgyptNote}
          </p>
        )}

        {egypt ? (
        <section className="card flex flex-col gap-2.5 p-3.5">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 flex-none place-items-center rounded-[7px] border border-line text-[calc(10px*var(--ui-scale,1))] font-bold text-ink3">
              3
            </span>
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.step3}</b>
          </div>

          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-[10px] border border-dashed border-line px-3 py-5">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setProof(f.name);
                  say(fill(d.imageChosen, { name: f.name }));
                }
              }}
            />
            <span className="text-ink3">
              <Icon name="download" size={18} />
            </span>
            <span className="rounded-[8px] border border-line bg-surface px-4 py-2 text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">
              {d.pickImage}
            </span>
            <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{proof ? proof : d.noImage}</span>
          </label>
          <span className="text-[calc(9.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.uploadHint}</span>

          <label className="flex flex-col gap-1.5">
            <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3">{d.refLabel}</span>
            <input
              type="text"
              dir="ltr"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder={d.refPlaceholder}
              className="h-10 w-full rounded-[9px] border border-line bg-surface2 px-3 text-[calc(11.5px*var(--ui-scale,1))] font-mono tracking-[0.08em] text-ink outline-none placeholder:text-ink3/60 focus:border-gold/60"
            />
          </label>
        </section>
        ) : null}

        <button
          type="button"
          onClick={submit}
          className="min-h-11 rounded-[10px] bg-goldgrad px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk"
        >
          {egypt ? d.submit : d.continue}
        </button>
        {/* The kids mode is previewed here, not sold: the switch moves the local plan so the safe mode can be
            looked at, and the card says in one line that real enforcement needs a server. */}
        <section className="card flex flex-col gap-2 p-4">
          <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{t.kidsSafe.preview}</b>
          <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">{t.kidsSafe.honest}</p>
          <label className="flex flex-col gap-1.5">
            <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{t.kidsSafe.codeLabel}</span>
            <div className="flex gap-2">
              <input
                value={parentDraft}
                onChange={(e) => setParentDraft(e.target.value)}
                placeholder={t.kidsSafe.codePlaceholder}
                aria-label={t.kidsSafe.codeLabel}
                className="h-10 min-w-0 flex-1 rounded-[9px] border border-line bg-surface2 px-3 text-[calc(11.5px*var(--ui-scale,1))] text-ink placeholder:text-ink3 focus:border-gold"
              />
              <button
                type="button"
                onClick={() => {
                  const code = parentDraft.trim();
                  setParentCode(code ? code : null);
                  setParentDraft('');
                  say(t.kidsSafe.codeSaved);
                }}
                className="h-10 flex-none rounded-[9px] border border-gold/40 bg-surface2 px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
              >
                {t.kidsSafe.codeSubmit}
              </button>
            </div>
          </label>
          <button
            type="button"
            onClick={() => {
              const on = state.plan !== 'teen';
              applyPlan(on ? 'teen' : 'free');
              say(on ? t.kidsSafe.previewOn : t.kidsSafe.home);
            }}
            className="h-10 rounded-[9px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
          >
            {state.plan === 'teen' ? t.kidsSafe.previewOn : t.kidsSafe.preview}
          </button>
        </section>
        <span className="pb-1 text-center text-[calc(9.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.footnote}</span>
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
