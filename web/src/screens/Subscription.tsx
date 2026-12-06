import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { useI18n } from '../i18n';
import { isEgyptVisitor } from '../lib/egypt';
import { useStore } from '../store';
import { SettingsTabs } from '../ui/ScreenLinks';

/* 50 · 51 — /subscription. اختيار الباقة، رقم المحفظة، وإثبات التحويل.
   الأسعار أرقام بيانات مش نصوص مترجمة. الزرار الذهبي الوحيد في الشاشة هو "أرسل الطلب". */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

const WALLET = '0100 0000 0000';

type Plan = { id: string; months: 'perMonth' | 'perTwoMonths' | 'perYear'; price: number; off: number };

const PLANS: Plan[] = [
  { id: 'm1', months: 'perMonth', price: 150, off: 0 },
  { id: 'm2', months: 'perTwoMonths', price: 270, off: 10 },
  { id: 'y1', months: 'perYear', price: 1200, off: 33 },
];

const TIERS = ['tierAdult', 'tierTeen', 'tierFamily'] as const;

export function Subscription() {
  const { t } = useI18n();
  const d = t.subscription;
  const go = useNavigate();
  const [egypt] = useState(isEgyptVisitor);
  const [tier, setTier] = useState<(typeof TIERS)[number]>('tierAdult');
  const [plan, setPlan] = useState('y1');
  const [proof, setProof] = useState('');
  const [ref, setRef] = useState('');
  const [toast, setToast] = useState('');
  const { choosePlan } = useStore();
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
    choosePlan(d[chosen.months], chosen.price.toLocaleString('en-US') + ' ' + d.currency, chosen.price);
    go('/subscription/done');
  };

  return (
    <Shell path="/subscription">
      <div className="flex flex-col gap-3">
        <header className="flex flex-col items-end gap-1 pt-1">
          <h1 className="m-0 text-title font-bold text-ink">{d.title}</h1>
          <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-goldBright">{d.kicker}</span>
          <span className="text-[10.5px] leading-[1.7] text-ink3">{egypt ? d.sub : d.subPlain}</span>
        </header>

        <SettingsTabs path="/subscription" />

        <section className="card flex flex-col gap-2.5 p-3.5">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 flex-none place-items-center rounded-[7px] border border-line text-[10px] font-bold text-ink3">
              1
            </span>
            <b className="text-[12.5px] font-bold text-ink">{d.step1}</b>
          </div>

          <div className="flex gap-1 rounded-[9px] border border-line bg-surface2 p-1">
            {TIERS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTier(k)}
                className={
                  'min-h-8 flex-1 rounded-[7px] px-2 text-[10.5px] font-semibold ' +
                  (tier === k ? 'bg-surface text-goldBright' : 'text-ink3')
                }
              >
                {d[k]}
              </button>
            ))}
          </div>

          {PLANS.map((p) => {
            const on = plan === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlan(p.id)}
                className={
                  'flex min-h-11 items-center gap-2 rounded-[9px] border px-3 ' +
                  (on ? 'border-gold/60 bg-gold/[0.06]' : 'border-line bg-surface2')
                }
              >
                <b className="flex-none text-[11.5px] font-bold text-ink">{d[p.months]}</b>
                {p.off ? (
                  <span className="flex-none rounded-full border border-gold/40 px-1.5 py-0.5 text-[9px] font-semibold text-goldBright">
                    {fill(d.off, { n: p.off })}
                  </span>
                ) : null}
                <span className="flex-1" />
                <b className="flex-none text-[12px] font-bold text-ink">{p.price.toLocaleString('en-US')}</b>
                <span className="flex-none text-[9.5px] text-ink3">{d.currency}</span>
                <span
                  className={
                    'grid h-4 w-4 flex-none place-items-center rounded-full border ' +
                    (on ? 'border-gold' : 'border-line')
                  }
                >
                  {on ? <span className="h-2 w-2 rounded-full bg-gold" /> : null}
                </span>
              </button>
            );
          })}
          <span className="text-[9.5px] text-ink3">{d.pricesNote}</span>
        </section>

        {egypt ? (
        <section className="card flex flex-col gap-2.5 p-3.5">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 flex-none place-items-center rounded-[7px] border border-line text-[10px] font-bold text-ink3">
              2
            </span>
            <b className="text-[12.5px] font-bold text-ink">{d.step2}</b>
          </div>
          <div className="flex items-center gap-2 rounded-[9px] border border-line bg-surface2 px-3 py-2.5">
            <span className="text-ink3">
              <Icon name="device" size={14} />
            </span>
            <span dir="ltr" className="flex-1 text-[12px] font-semibold tracking-[0.08em] text-ink">
              {WALLET}
            </span>
          </div>
          <button
            type="button"
            onClick={copy}
            className="min-h-10 rounded-[9px] border border-line bg-surface px-4 text-[11px] font-bold text-ink"
          >
            {d.copy}
          </button>
          <span className="text-[9.5px] leading-[1.7] text-ink3">{d.walletHint}</span>
        </section>
        ) : (
          <p className="m-0 rounded-[10px] border border-line bg-surface px-3.5 py-3 text-[10px] leading-[1.8] text-ink3">
            {d.notEgyptNote}
          </p>
        )}

        {egypt ? (
        <section className="card flex flex-col gap-2.5 p-3.5">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 flex-none place-items-center rounded-[7px] border border-line text-[10px] font-bold text-ink3">
              3
            </span>
            <b className="text-[12.5px] font-bold text-ink">{d.step3}</b>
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
            <span className="rounded-[8px] border border-line bg-surface px-4 py-2 text-[11px] font-bold text-ink">
              {d.pickImage}
            </span>
            <span className="text-[9.5px] text-ink3">{proof ? proof : d.noImage}</span>
          </label>
          <span className="text-[9.5px] leading-[1.7] text-ink3">{d.uploadHint}</span>

          <label className="flex flex-col gap-1.5">
            <span className="text-[10px] font-semibold text-ink3">{d.refLabel}</span>
            <input
              type="text"
              dir="ltr"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder={d.refPlaceholder}
              className="h-10 w-full rounded-[9px] border border-line bg-surface2 px-3 text-[11.5px] font-mono tracking-[0.08em] text-ink outline-none placeholder:text-ink3/60 focus:border-gold/60"
            />
          </label>
        </section>
        ) : null}

        <button
          type="button"
          onClick={submit}
          className="min-h-11 rounded-[10px] bg-goldgrad px-4 text-[11.5px] font-bold text-goldInk"
        >
          {egypt ? d.submit : d.continue}
        </button>
        <span className="pb-1 text-center text-[9.5px] leading-[1.7] text-ink3">{d.footnote}</span>
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
