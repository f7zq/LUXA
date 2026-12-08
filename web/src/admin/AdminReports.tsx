import { useMemo, useState } from 'react';
import { num } from '../lib/numbers';
import { useI18n } from '../i18n';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { useAdminNotes, useAdminTickets } from './local';
import { useStored } from '../lib/useStored';
import { useStore } from '../store';
import type { Coupon, MediaFile } from './api';

/* الشاشة 6 — التقارير. كل رقم هنا محسوب من التخزين المحلي على هذا الجهاز: التذاكر والملاحظات
   والكوبونات والمكتبة وما كتبه القارئ. مفيش أي رقم تجريبي، ولو الستور فاضي تظهر «لا توجد بيانات بعد». */

type Tab = 'growth' | 'revenue' | 'learning' | 'community';
type Range = 7 | 30 | 90;
const TABS: Tab[] = ['growth', 'revenue', 'learning', 'community'];

export function AdminReports() {
  const { lang } = useI18n();
  const c = useAdminCopy();
  const d = c.reports;
  const [tab, setTab] = useState<Tab>('growth');
  const [range, setRange] = useState<Range>(30);
  const [tickets] = useAdminTickets();
  const [notes] = useAdminNotes();
  const [coupons] = useStored<Coupon[]>('luxa-admin-coupons', []);
  const [media] = useStored<MediaFile[]>('luxa-admin-media', []);
  const { s } = useStore();

  const open = tickets.filter((t) => t.state !== 'closed').length;
  const notesCount = Object.values(notes).filter((v) => typeof v === 'string' && v.trim()).length;
  const couponUses = coupons.reduce((t, k) => t + (Number(k.used) || 0), 0);

  const series = useMemo(() => {
    const out: { day: string; count: number }[] = [];
    const today = new Date();
    for (let i = range - 1; i >= 0; i--) {
      const d0 = new Date(today);
      d0.setDate(today.getDate() - i);
      const key = d0.toISOString().slice(0, 10);
      out.push({ day: key, count: tickets.filter((t) => t.at === key).length });
    }
    return out;
  }, [tickets, range]);
  const activeDays = series.filter((p) => p.count > 0).length;
  const hasSeries = activeDays > 1;

  const cardsFor = (): { key: keyof typeof d.cards; value: number | null }[] => {
    if (tab === 'growth') {
      return [
        { key: 'signups', value: tickets.length },
        { key: 'activeWeek', value: open },
        { key: 'retained', value: notesCount },
      ];
    }
    if (tab === 'revenue') {
      return [
        { key: 'mrr', value: coupons.length },
        { key: 'churn', value: couponUses },
        { key: 'arpu', value: null },
      ];
    }
    if (tab === 'learning') {
      return [
        { key: 'completion', value: media.length },
        { key: 'lessons', value: null },
        { key: 'dropOff', value: null },
      ];
    }
    return [
      { key: 'reports', value: s.posts.length },
      { key: 'posts', value: s.convos.length },
      { key: 'response', value: s.sent.length },
    ];
  };

  const exportRows = () => {
    const rows = [['day', 'tickets'], ...series.map((r) => [r.day, String(r.count)])];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'luxa-report-' + tab + '.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const chart = (
    <div className="flex flex-col gap-1">
      {hasSeries ? (
        <>
          <svg viewBox="0 0 100 34" className="h-[110px] w-full" preserveAspectRatio="none" role="img" aria-hidden="true">
            {series.map((p, i) => {
              const max = Math.max(1, ...series.map((x) => x.count));
              const h = p.count === 0 ? 0 : Math.max(1.6, (p.count / max) * 28);
              const bw = 100 / Math.max(1, series.length);
              return <rect key={i} x={i * bw + bw * 0.2} y={31 - h} width={bw * 0.6} height={h} className="fill-gold/70" rx={0.6} />;
            })}
            <line x1="0" y1="31" x2="100" y2="31" className="stroke-line" strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="flex justify-between text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
            <span>{series[0]?.day.slice(5).replace('-', '/')}</span>
            <span>{series[series.length - 1]?.day.slice(5).replace('-', '/')}</span>
          </div>
        </>
      ) : (
        <div className="flex h-[110px] items-center justify-center rounded-[9px] border border-line bg-surface2">
          <span className="px-2 text-center text-[calc(11px*var(--ui-scale,1))] text-ink3">{activeDays === 0 ? d.noData : d.chartThin}</span>
        </div>
      )}
    </div>
  );

  return (
    <AdminShell section="reports" title={d.title}>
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

        <div className="card flex flex-col gap-2 p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-[8px] border border-line bg-surface2 p-0.5">
              {([7, 30, 90] as Range[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  aria-pressed={range === r}
                  className={
                    'min-h-7 hit44 rounded-[6px] px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                    (range === r ? 'bg-surface text-goldBright' : 'text-ink3')
                  }
                >
                  {r === 7 ? d.range.d7 : r === 30 ? d.range.d30 : d.range.d90}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={exportRows}
              disabled={!hasSeries}
              className="ms-auto h-8 rounded-[8px] border border-gold/45 bg-surface2 px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright disabled:cursor-not-allowed disabled:border-line disabled:text-ink3"
            >
              {d.export}
            </button>
          </div>
          {chart}
          <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.hint}</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {cardsFor().map((card) => (
            <div key={card.key} className="card flex flex-col gap-1 p-3">
              <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.cards[card.key]}</span>
              {card.value === null ? (
                <span className="pt-1 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.noData}</span>
              ) : (
                <span className="pt-1 text-[calc(22px*var(--ui-scale,1))] font-bold leading-[1.25] text-ink">
                  {num(card.value, lang)} {d.units[card.key]}
                </span>
              )}
            </div>
          ))}
        </div>

        <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.compare}</p>
      </div>
    </AdminShell>
  );
}
