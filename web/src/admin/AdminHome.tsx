import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { useI18n } from '../i18n';
import { countRow, dateLabel, dateTimeLabel, num } from '../lib/numbers';
import { adminApi, adminData, type Stats } from './api';
import { AdminStress } from './AdminStress';
import { useAdminNotes, useAdminTickets } from './local';

/* الشاشة 1 — الرئيسية. أربع بطاقات، رسم واحد للفترة المختارة، ما يحتاج إجراءً، آخر نشاط، واختصارات.
   كل رقم يصل من طبقة الخدمات، والشاشة تقول ذلك في سطر واحد أسفل الرسم. */

type Range = 7 | 30 | 90;

function Spark({ points }: { points: { signups: number; revenue: number }[] }) {
  const w = 100;
  const h = 34;
  const maxS = Math.max(1, ...points.map((p) => p.signups));
  const maxR = Math.max(1, ...points.map((p) => p.revenue));
  const line = points
    .map((p, i) => `${(i / Math.max(1, points.length - 1)) * w},${h - (p.signups / maxS) * (h - 4) - 2}`)
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[92px] w-full" preserveAspectRatio="none" role="img" aria-hidden="true">
      {points.map((p, i) => {
        const bw = w / points.length;
        const bh = (p.revenue / maxR) * (h - 8);
        return <rect key={i} x={i * bw + bw * 0.25} y={h - bh} width={bw * 0.5} height={bh} className="fill-gold/25" />;
      })}
      <polyline points={line} fill="none" className="stroke-goldBright" strokeWidth="1.1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function AdminHome() {
  const c = useAdminCopy();
  const { lang } = useI18n();
  const [stats, setStats] = useState<Stats | null>(() => adminData.stats());
  const [range, setRange] = useState<Range>(30);

  useEffect(() => {
    let alive = true;
    void adminApi.stats().then((s) => {
      if (alive) setStats(s);
    });
    return () => {
      alive = false;
    };
  }, []);

  const series = useMemo(() => (stats ? stats.series.slice(-range) : []), [stats, range]);
  const fmt = (n: number) => n.toLocaleString('en-US');
  /* بطاقة قيمتها عدد تُكتب بعددها ومعدوده («حساب واحد»، «٣ ملاحظات»): رقم وحده في هذا الخط يُقرأ كأنه فاصل.
     والإيراد مبلغ، فصفرُه يُقال بكلمة لا بشرطة. */
  const cardText = (key: string, n: number) =>
    key === 'tickets' ? countRow(n, lang, c.home.counts.tickets)
    : key === 'notes' ? countRow(n, lang, c.home.counts.notes)
    : key === 'members' ? countRow(n, lang, c.home.counts.members)
    : n === 0 ? c.home.revenueNone : num(n, lang);

  /* كل رقم في البطاقات من هذا الجهاز: التذاكر المفتوحة من صندوق الدعم، والملاحظات من ملفات المستخدمين،
     والحساب الواحد هو الحساب المسجّل هنا. الأرقام التجريبية (تسجيلات اليوم، نسبة الإتمام) اتشالت. */
  const [tickets] = useAdminTickets();
  const [notes] = useAdminNotes();
  /* المدة المختارة فوق الرسم تحكم بطاقة التذاكر أيضًا: العدد من نفس الشريحة الزمنية، والبطاقة تقول ذلك. */
  const cutoff = Date.now() - range * 86_400_000;
  const openTickets = tickets.filter((t) => {
    if (t.state === 'closed') return false;
    const ts = Date.parse(t.at);
    return Number.isFinite(ts) ? ts >= cutoff : true;
  }).length;
  const noteCount = Object.values(notes).filter((v) => (v || '').trim().length > 0).length;
  const cards = stats
    ? [
        { key: 'tickets' as const, value: fmt(openTickets) },
        { key: 'notes' as const, value: fmt(noteCount) },
        { key: 'members' as const, value: fmt(1) },
        { key: 'revenue' as const, value: stats.monthRevenue === null ? null : fmt(stats.monthRevenue) },
      ]
    : [];

  /* #150: لوحة واحدة تجمع كل ما ينتظر قرارًا، مرتّبة بالأولوية: المال، ثم الإشراف، ثم الدعم، ثم المحتوى.
     كل سطر يقود إلى شاشته المفلترة، والقائمة من بيانات اللوحة نفسها لا من نص ثابت. */
  const attention = [
    ...adminData.transactions().filter((r) => r.state === 'failed').map((r) => ({ key: `f-${r.id}`, rank: 1, what: c.home.attention.failedPay, who: `#TX-${r.id.replace(/^t-/, '')}`, when: r.at, to: '/admin/billing' })),
    ...adminData.transactions().filter((r) => r.state === 'pending').map((r) => ({ key: `p-${r.id}`, rank: 2, what: c.home.attention.pendingPay, who: `#TX-${r.id.replace(/^t-/, '')}`, when: r.at, to: '/admin/billing' })),
    ...adminData.queue().map((q) => ({ key: `q-${q.id}`, rank: 3, what: c.home.attention.report, who: `#RP-${q.id.replace(/^q-/, '')}`, when: q.at, to: '/admin/community' })),
    ...tickets.filter((t) => t.state !== 'closed').map((t) => ({ key: `t-${t.id}`, rank: 4, what: c.home.attention.ticket, who: `#TK-${t.id.replace(/^k-/, '')}`, when: t.at, to: '/admin/support?state=open' })),
    ...adminData.lessons().filter((l) => l.state === 'draft').map((l) => ({ key: `d-${l.id}`, rank: 5, what: c.home.attention.draft, who: `#LS-${l.id.replace(/^l-/, '')}`, when: l.updatedAt, to: '/admin/content' })),
  ].sort((x, y) => x.rank - y.rank);

  /* #151: السجل من بيانات اللوحة، وآخر خمسة أفعال فقط في الرئيسية. */
  const recent = adminData.audit().slice(0, 3);

  return (
    <AdminShell section="home" title={c.home.title}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{c.home.lead}</p>
        <p className="m-0 rounded-[9px] border border-gold/40 bg-gold/[0.06] px-3 py-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">
          {c.home.previewNote}
        </p>

        <section aria-labelledby="admin-attention" className="card flex flex-col gap-2 p-3.5">
          <b id="admin-attention" className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{c.home.attention.title}</b>
          <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{c.home.attention.lead}</span>
          {attention.length === 0 ? (
            <span className="rounded-[9px] border border-line bg-surface2 px-3 py-2 text-[calc(11px*var(--ui-scale,1))] text-ink2">{c.home.attention.empty}</span>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {attention.map((r) => (
                <li key={r.key} className="rounded-[9px] border border-line bg-surface2">
                  {/* الصف كله هو الهدف: مساحته ٤٤ ارتفاعًا، والزر المرسوم صغير داخله */}
                  <Link to={r.to} className="flex min-h-11 items-center justify-between gap-2 px-2.5 py-1.5 hover:bg-surface3">
                    <span className="min-w-0">
                      <b className="block truncate text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink">{r.what}</b>
                      <span className="block truncate text-[calc(10px*var(--ui-scale,1))] text-ink3">{r.who} · {dateLabel(r.when, lang)}</span>
                    </span>
                    <span className="flex-none rounded-full border border-gold/50 bg-gold/10 px-2.5 py-1 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright">
                      {c.home.attention.go}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <AdminStress />

        {/* the number of cards depends on what the build can count, so the row fills itself instead of
            leaving an empty cell at the end */}
        <div className="grid gap-2.5 sm:grid-cols-2 xl:auto-cols-fr xl:grid-flow-col">
          {stats === null
            ? [0, 1, 2, 3].map((i) => (
                <div key={i} className="card h-[74px] animate-pulse p-3" aria-hidden="true" />
              ))
            : cards.filter((card) => card.value !== null).map((card) => {
                /* كل رقم في الرئيسية بيقود للقائمة اللي وراه، فمافيش رقم من غير طريق */
                /* كل رقم يقود إلى قائمته المفلترة: التذاكر تفتح على المفتوحة، والإيراد على الفواتير. */
                const to =
                  card.key === 'tickets'
                    ? '/admin/support?state=open'
                    : card.key === 'revenue'
                      ? '/admin/billing'
                      : '/admin/users';
                const period =
                  card.key === 'tickets'
                    ? c.home.periods.range.replace('{d}', num(range, lang))
                    : card.key === 'revenue'
                      ? c.home.periods.month
                      : c.home.periods.all;
                return (
                  <Link key={card.key} to={to} className="card flex flex-col gap-1 p-3 hover:border-gold/50">
                    <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{c.home.cards[card.key]}</span>
                    <b className="text-[calc(13px*var(--ui-scale,1))] font-bold leading-[1.6] text-ink">{cardText(card.key, Number(card.value))}</b>
                    <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{period}</span>
                  </Link>
                );
              })}
        </div>

        {/* #151: آخر الأفعال في الصفحة الأولى نفسها، لا مدفونة في تبويب داخل الإعدادات. */}
        <section aria-labelledby="admin-recent" className="card flex flex-col gap-2 p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <b id="admin-recent" className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{c.home.recent.title}</b>
            <Link to="/admin/settings?tab=audit" className="tap24 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright underline underline-offset-4">
              {c.home.recent.all}
            </Link>
          </div>
          {recent.length === 0 ? (
            <span className="rounded-[9px] border border-line bg-surface2 px-3 py-2 text-[calc(11px*var(--ui-scale,1))] text-ink2">{c.home.recent.empty}</span>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {recent.map((r) => (
                <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-2 border-b border-line/60 pb-1.5 last:border-0 last:pb-0">
                  <span className="min-w-0 text-[calc(11px*var(--ui-scale,1))] text-ink2">
                    <span className="text-ink3">{dateTimeLabel(r.at, lang)}</span> · {r.action} · <span className="text-ink3">#AU-{r.id.replace(/^a-/, '')}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card flex flex-col gap-2 p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{c.home.chart}</b>
            <div className="ms-auto flex gap-1 rounded-[8px] border border-line bg-surface2 p-0.5">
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
                  {r === 7 ? c.home.range.d7 : r === 30 ? c.home.range.d30 : c.home.range.d90}
                </button>
              ))}
            </div>
          </div>
          <Spark points={series} />
          <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{c.home.chartHint}</span>
        </section>

        <div className="grid gap-3 lg:grid-cols-2">
          <section className="card flex flex-col gap-1.5 p-3.5">
            <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{c.home.needs}</b>
            {stats === null ? null : (
              <ul className="m-0 flex list-none flex-col p-0">
                {/* العدّاد من صندوق التذاكر الحقيقي؛ البلاغات والمدفوعات ماكانتش من الستور فاتشالت */}
                <li className="flex items-center gap-2 border-b border-line py-2 last:border-0">
                  <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{c.home.needsRows.tickets}</span>
                  <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldBright">{countRow(openTickets, lang, c.home.counts.ticketsRow)}</b>
                </li>
              </ul>
            )}
          </section>

          <section className="card flex flex-col gap-1.5 p-3.5">
            <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{c.home.activity}</b>
            {stats === null ? null : (
              <ul className="m-0 flex list-none flex-col p-0">
                {stats.activity.map((row, i) => (
                  <li key={i} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
                    <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">
                      {c.home.activityRows[row.key]} · #AC-{String(i + 1).padStart(2, '0')}
                    </span>
                    <span dir="ltr" className="flex-none font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                      {dateTimeLabel(row.at, lang)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="card flex flex-col gap-2 p-3.5">
          <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{c.home.shortcuts}</b>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/content"
              className="rounded-[9px] border border-gold/45 bg-surface2 px-3 py-2 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright no-underline"
            >
              {c.home.shortcutRows.lesson}
            </Link>
            <Link
              to="/admin/messages"
              className="rounded-[9px] border border-line bg-surface2 px-3 py-2 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2 no-underline"
            >
              {c.home.shortcutRows.announce}
            </Link>
            <Link
              to="/admin/users"
              className="rounded-[9px] border border-line bg-surface2 px-3 py-2 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2 no-underline"
            >
              {c.home.shortcutRows.user}
            </Link>
          </div>
        </section>

        <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{c.home.mock}</p>
      </div>
    </AdminShell>
  );
}
