import { useEffect, useMemo, useState } from 'react';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { adminApi, adminData, type Stats } from './api';

/* الشاشة 6 — التقارير. أربعة تبويبات، ولكل واحد مرشح فترة ومقارنة بالفترة السابقة وتصدير CSV.
   كل رقم من طبقة الخدمات، والشاشة تقول ذلك في سطر واحد. */

type Tab = 'growth' | 'revenue' | 'learning' | 'community';
type Range = 7 | 30 | 90;
const TABS: Tab[] = ['growth', 'revenue', 'learning', 'community'];

export function AdminReports() {
  const c = useAdminCopy();
  const d = c.reports;
  const [tab, setTab] = useState<Tab>('growth');
  const [range, setRange] = useState<Range>(30);
  const [stats, setStats] = useState<Stats | null>(() => adminData.stats());

  useEffect(() => {
    let alive = true;
    void adminApi.stats().then((s) => {
      if (alive) setStats(s);
    });
    return () => {
      alive = false;
    };
  }, []);

  const slice = useMemo(() => (stats ? stats.series.slice(-range) : []), [stats, range]);
  const prev = useMemo(() => (stats ? stats.series.slice(-range * 2, -range) : []), [stats, range]);
  const sum = (rows: { signups: number }[]) => rows.reduce((t, r) => t + r.signups, 0);

  const change = (now: number, before: number): { dir: 'up' | 'down' | 'flat'; pct: number } => {
    if (before === 0) return { dir: now === 0 ? 'flat' : 'up', pct: 0 };
    const pct = Math.round(((now - before) / before) * 100);
    return { dir: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat', pct: Math.abs(pct) };
  };

  const fmt = (n: number | null) => (n === null ? null : n.toLocaleString('en-US'));

  const cardsFor = (): { key: keyof typeof d.cards; value: string | null }[] => {
    if (!stats) return [];
    if (tab === 'growth') {
      const now = sum(slice);
      const ch = change(now, sum(prev));
      return [
        { key: 'signups', value: fmt(now) },
        { key: 'activeWeek', value: fmt(stats.activeSubs) },
        { key: 'retained', value: prev.length === 0 ? d.noPrev : ch.dir === 'flat' ? d.flat : (ch.dir === 'up' ? d.up : d.down) + ' ' + ch.pct + '٪' },
      ];
    }
    if (tab === 'revenue') {
      return [
        { key: 'mrr', value: fmt(stats.monthRevenue) },
        { key: 'churn', value: null },
        { key: 'arpu', value: null },
      ];
    }
    if (tab === 'learning') {
      return [
        { key: 'completion', value: fmt(stats.completion) },
        { key: 'lessons', value: null },
        { key: 'dropOff', value: null },
      ];
    }
    return [
      { key: 'reports', value: fmt(stats.needsAction.find((n) => n.key === 'reports')?.count ?? 0) },
      { key: 'posts', value: null },
      { key: 'response', value: null },
    ];
  };

  const exportRows = () => {
    const rows = [['day', 'signups', 'revenue'], ...slice.map((r) => [r.day, String(r.signups), String(r.revenue)])];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'luxa-report-' + tab + '.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const chart = (
    <svg viewBox="0 0 100 34" className="h-[110px] w-full" preserveAspectRatio="none" role="img" aria-hidden="true">
      {slice.map((p, i) => {
        const max = Math.max(1, ...slice.map((x) => (tab === 'revenue' ? x.revenue : x.signups)));
        const v = tab === 'revenue' ? p.revenue : p.signups;
        const h = (v / max) * 30;
        const bw = 100 / Math.max(1, slice.length);
        return <rect key={i} x={i * bw + bw * 0.2} y={34 - h} width={bw * 0.6} height={h} className="fill-gold/40" />;
      })}
    </svg>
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
                    'min-h-7 rounded-[6px] px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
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
              className="ms-auto h-8 rounded-[8px] border border-gold/45 bg-surface2 px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
            >
              {d.export}
            </button>
          </div>
          {chart}
          <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.hint}</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {stats === null
            ? [0, 1, 2].map((i) => <div key={i} className="card h-[74px] animate-pulse p-3" aria-hidden="true" />)
            : cardsFor().map((card) => (
                <div key={card.key} className="card flex flex-col gap-1 p-3">
                  <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.cards[card.key]}</span>
                  <b className="font-en text-[calc(20px*var(--ui-scale,1))] font-bold leading-none text-ink">
                    {card.value === null ? <span className="text-[calc(10.5px*var(--ui-scale,1))] font-normal text-ink3">{d.noData}</span> : card.value}
                  </b>
                </div>
              ))}
        </div>

        <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.compare}</p>
      </div>
    </AdminShell>
  );
}
