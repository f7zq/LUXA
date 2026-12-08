import { useCallback, useMemo, useState } from 'react';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { type Coupon, type Subscriber, type Transaction } from './api';
import { useStored } from '../lib/useStored';
import { usePrices, type PlanId } from '../lib/prices';
import { LIMIT_KEYS, useLimits } from '../lib/limits';
import { useI18n } from '../i18n';
import { ofCount, dateTimeLabel } from '../lib/numbers';

/* الشاشة 5 — الاشتراكات والمدفوعات. أربعة تبويبات: المشتركون، المعاملات، الخطط، الكوبونات.
   أسعار الخطط هنا هي نفس الأرقام التي تظهر في صفحة الأسعار وصفحة الاشتراك، لأنها من مكان واحد. */

type Tab = 'subs' | 'tx' | 'plans' | 'coupons';
const TABS: Tab[] = ['subs', 'tx', 'plans', 'coupons'];
const PLAN_IDS: PlanId[] = ['m1', 'm2', 'y1', 'kids'];

export function AdminBilling() {
  const c = useAdminCopy();
  const { t, lang } = useI18n();
  const d = c.billing;
  const [tab, setTab] = useState<Tab>('subs');
  /* المشتركون والمعاملات من التخزين المحلي: مفيش أرقام مخترعة، ولو الستور فاضي يظهر empty state. */
  const [subs] = useStored<Subscriber[]>('luxa-admin-subs', []);
  const [tx] = useStored<Transaction[]>('luxa-admin-tx', []);
  /* الكوبونات بقت على الستور المحلي: تُضاف وتُحذف هنا وتفضل بعد الريلود. */
  const [coupons, setCoupons] = useStored<Coupon[]>('luxa-admin-coupons', []);
  const [draftCoupon, setDraftCoupon] = useState({ code: '', off: '', cap: '' });
  const [subState, setSubState] = useState<Subscriber['state'] | 'all'>('all');
  const [txState, setTxState] = useState<Transaction['state'] | 'all'>('all');
  const [prices, setPrices] = usePrices();
  const [limits, setLimits] = useLimits();

  /* مفيش خادم يُسأل، فمفيش حالة فشل: المصدر هو التخزين المحلي. */
  const [failed] = useState(false);
  const load = useCallback(() => {}, []);

  const subList = useMemo(
    () => (subs ?? []).filter((s) => subState === 'all' || s.state === subState),
    [subs, subState],
  );
  const txList = useMemo(() => (tx ?? []).filter((t) => txState === 'all' || t.state === txState), [tx, txState]);

  const setPrice = (id: PlanId, raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    setPrices((p) => ({ ...p, [id]: digits ? Number(digits) : null }));
  };

  const setLimit = (id: PlanId, key: (typeof LIMIT_KEYS)[number], raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    setLimits((l) => ({ ...l, [id]: { ...l[id], [key]: digits ? Number(digits) : null } }));
  };

  const pill = (on: boolean) =>
    'min-h-7 hit44 rounded-full border px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
    (on ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3');

  const txTone = (s: Transaction['state']) =>
    s === 'paid'
      ? 'border-gold/45 text-goldBright'
      : s === 'failed'
        ? 'border-danger/50 text-danger'
        : 'border-line text-ink3';

  return (
    <AdminShell section="billing" title={d.title}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{d.lead}</p>

        <div className="flex gap-1 overflow-x-auto rounded-[9px] border border-line bg-surface2 p-1">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={
                'min-h-8 flex-none whitespace-nowrap rounded-[7px] px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                (tab === t ? 'bg-surface text-goldBright' : 'text-ink3')
              }
            >
              {d.tabs[t]}
            </button>
          ))}
        </div>

        {failed ? (
          <div className="card flex flex-col items-center gap-2 p-6">
            <span className="text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{d.error}</span>
            <button type="button" onClick={load} className="h-9 rounded-[8px] border border-gold/45 bg-surface2 px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright">
              {d.retry}
            </button>
          </div>
        ) : subs === null || tx === null ? (
          <div className="card flex flex-col gap-2 p-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-[7px] bg-surface2" aria-hidden="true" />
            ))}
          </div>
        ) : (
          <>
            {tab === 'subs' && (
              <>
                <div className="flex flex-wrap items-center gap-1">
                  {(['all', 'active', 'trial', 'late', 'canceled', 'ended'] as (Subscriber['state'] | 'all')[]).map((s) => (
                    <button key={s} type="button" onClick={() => setSubState(s)} aria-pressed={subState === s} className={pill(subState === s)}>
                      {s === 'all' ? d.all : d.subStates[s]}
                    </button>
                  ))}
                </div>
                {subList.length === 0 ? (
                  <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.empty}</p>
                ) : (
                  <div className="card overflow-hidden p-0">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                          <th className="p-2 text-start font-semibold">{d.subCols.name}</th>
                          <th className="p-2 text-start font-semibold">{d.subCols.plan}</th>
                          <th className="p-2 text-start font-semibold">{d.subCols.state}</th>
                          <th className="hidden p-2 text-start font-semibold sm:table-cell">{d.subCols.renews}</th>
                          <th className="hidden p-2 text-start font-semibold sm:table-cell">{d.subCols.method}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {subList.map((r) => (
                          <tr key={r.id} className="border-b border-line last:border-0">
                            <td className="max-w-[180px] p-2">
                              <b dir="ltr" className="block truncate font-en text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{'#SB-' + r.id.replace(/^s-/, '')}</b>
                            </td>
                            <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{c.users.plans[r.plan]}</td>
                            <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{d.subStates[r.state]}</td>
                            <td dir="ltr" className="hidden p-2 font-en text-[calc(10px*var(--ui-scale,1))] text-ink3 sm:table-cell">
                              {r.renewsAt}
                            </td>
                            <td className="hidden p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3 sm:table-cell">{r.method}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {tab === 'tx' && (
              <>
                <div className="flex flex-wrap items-center gap-1">
                  {(['all', 'paid', 'pending', 'refunded', 'failed'] as (Transaction['state'] | 'all')[]).map((s) => (
                    <button key={s} type="button" onClick={() => setTxState(s)} aria-pressed={txState === s} className={pill(txState === s)}>
                      {s === 'all' ? d.all : d.txStates[s]}
                    </button>
                  ))}
                </div>
                {txList.length === 0 ? (
                  <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.empty}</p>
                ) : (
                  <div className="card overflow-hidden p-0">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                          <th className="p-2 text-start font-semibold">{d.txCols.id}</th>
                          <th className="p-2 text-start font-semibold">{d.txCols.user}</th>
                          <th className="p-2 text-start font-semibold">{d.txCols.amount}</th>
                          <th className="p-2 text-start font-semibold">{d.txCols.state}</th>
                          <th className="hidden p-2 text-start font-semibold sm:table-cell">{d.txCols.method}</th>
                          <th className="hidden p-2 text-start font-semibold sm:table-cell">{d.txCols.at}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {txList.map((r) => (
                          <tr key={r.id} className="border-b border-line last:border-0">
                            <td dir="ltr" className="p-2 font-en text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
                              {r.id}
                            </td>
                            <td dir="ltr" className="max-w-[160px] truncate p-2 font-en text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{'#TX-' + r.id.replace(/^t-/, '')}</td>
                            <td className="p-2 font-en text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">
                              {r.amount === null ? <span className="text-[calc(10px*var(--ui-scale,1))] font-normal text-ink3">{d.noAmount}</span> : r.amount.toLocaleString('en-US')}
                            </td>
                            <td className="p-2">
                              <span className={'rounded-full border px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' + txTone(r.state)}>
                                {d.txStates[r.state]}
                              </span>
                            </td>
                            <td className="hidden p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3 sm:table-cell">{r.method}</td>
                            <td dir="ltr" className="hidden p-2 font-en text-[calc(10px*var(--ui-scale,1))] text-ink3 sm:table-cell">
                              {dateTimeLabel(r.at, lang)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {tab === 'plans' && (
              <>
                <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{d.priceTitle}</b>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {PLAN_IDS.map((id) => (
                    <label key={id} className="card flex flex-col gap-1 p-3">
                      <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{id === 'kids' ? t.kidsLock.planName : t.subscription[id === 'm1' ? 'perMonth' : id === 'm2' ? 'perTwoMonths' : 'perYear']}</b>
                      <span className="flex items-center gap-1.5">
                        <input
                          value={prices[id] === null ? '' : String(prices[id])}
                          onChange={(e) => setPrice(id, e.target.value)}
                          inputMode="numeric"
                          dir="ltr"
                          placeholder={d.priceEmpty}
                          aria-label={d.pricePer[id]}
                          className="h-8 min-w-0 flex-1 rounded-[8px] border border-line bg-surface2 px-2 font-en text-[calc(12px*var(--ui-scale,1))] font-bold text-ink outline-none placeholder:text-[calc(10.5px*var(--ui-scale,1))] placeholder:font-normal placeholder:text-ink3 focus:border-gold/60"
                        />
                        <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{t.subscription.currency}</span>
                      </span>
                      <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.pricePer[id]}</span>
                    </label>
                  ))}
                </div>
                <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.priceNote}</p>
                <b className="mt-2 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{d.limitsTitle}</b>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {PLAN_IDS.map((id) => (
                    <div key={id} className="card flex flex-col gap-1.5 p-3">
                      <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">
                        {id === 'kids' ? t.kidsLock.planName : t.subscription[id === 'm1' ? 'perMonth' : id === 'm2' ? 'perTwoMonths' : 'perYear']}
                      </b>
                      {LIMIT_KEYS.map((k) => (
                        <label key={k} className="flex items-center justify-between gap-2">
                          <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.limitLabels[k]}</span>
                          <input
                            value={limits[id][k] === null ? '' : String(limits[id][k])}
                            onChange={(e) => setLimit(id, k, e.target.value)}
                            inputMode="numeric"
                            dir="ltr"
                            placeholder={d.limitEmpty}
                            aria-label={d.limitLabels[k]}
                            className="h-7 w-24 flex-none rounded-[7px] border border-line bg-surface2 px-2 font-en text-[calc(11px*var(--ui-scale,1))] font-bold text-ink outline-none placeholder:text-[calc(10px*var(--ui-scale,1))] placeholder:font-normal placeholder:text-ink3 focus:border-gold/60"
                          />
                        </label>
                      ))}
                    </div>
                  ))}
                </div>
                <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.limitsNote}</p>
              </>
            )}

            {tab === 'coupons' && (
              <div className="card flex flex-col gap-2 p-3.5">
                <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.couponNew}</b>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['code', 'off', 'cap'] as const).map((k) => (
                    <input
                      key={k}
                      value={draftCoupon[k]}
                      onChange={(e) =>
                        setDraftCoupon({ ...draftCoupon, [k]: k === 'code' ? e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) : e.target.value.replace(/[^0-9]/g, '').slice(0, 5) })
                      }
                      placeholder={d.couponPh[k]}
                      dir={k === 'code' ? 'ltr' : undefined}
                      className="h-9 w-full rounded-[8px] border border-line bg-surface2 px-2 text-[calc(11px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const code = draftCoupon.code.trim();
                      if (!code || coupons.some((x) => x.code === code)) return;
                      setCoupons([...coupons, { code, off: Number(draftCoupon.off || 0), used: 0, cap: Number(draftCoupon.cap || 0), expiresAt: '—' }]);
                      setDraftCoupon({ code: '', off: '', cap: '' });
                    }}
                    className="h-9 rounded-[9px] border border-gold/60 bg-gold/[0.1] px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
                  >
                    {d.couponAdd}
                  </button>
                  <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.couponSaved}</span>
                </div>
                {coupons.length === 0 && <span className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.couponEmpty}</span>}
              </div>
            )}

            {tab === 'coupons' && coupons.length > 0 && (
              <div className="card overflow-hidden p-0">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                      <th className="p-2 text-start font-semibold">{d.couponCols.code}</th>
                      <th className="p-2 text-start font-semibold">{d.couponCols.off}</th>
                      <th className="p-2 text-start font-semibold">{d.couponCols.used}</th>
                      <th className="p-2 text-start font-semibold">{d.couponCols.expires}</th>
                      <th className="p-2" aria-hidden="true" />
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.map((r) => (
                      <tr key={r.code} className="border-b border-line last:border-0">
                        <td dir="ltr" className="p-2 font-en text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">
                          {r.code}
                        </td>
                        <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{r.off}%</td>
                        <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
                          {ofCount(r.used, r.cap, lang)}
                        </td>
                        <td dir="ltr" className="p-2 font-en text-[calc(10px*var(--ui-scale,1))] text-ink3">
                          {r.expiresAt}
                        </td>
                        <td className="p-2">
                          <button
                            type="button"
                            onClick={() => setCoupons(coupons.filter((x) => x.code !== r.code))}
                            className="h-7 rounded-full border border-line px-2.5 text-[calc(10px*var(--ui-scale,1))] text-ink3"
                          >
                            {d.couponRemove}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.moneyNote}</p>
      </div>
    </AdminShell>
  );
}
