import { useEffect, useRef, useState } from 'react';
import { Shell } from '../ui/Shell';
import { Toast } from '../ui/Toast';
import { useI18n } from '../i18n';
import { num, ofCount, optMark } from '../lib/numbers';
import { zero } from '../lib/zero';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { LevelTest } from './LevelTest';
import { useLocation } from 'react-router-dom';
import { useStored } from '../lib/useStored';
import { Link } from 'react-router-dom';

/* 68 · 69 — /placement. اختبار تحديد المستوى: سؤال اختيار من متعدد بعدّاد جولة وشريط تقدم،
   وكل اختيار بيسجل ويعدّي للسؤال اللي بعده. الجمل والاختيارات بيانات إنجليزية في الملف. */


const ITEMS = [
  { id: 'p1', sentence: 'She ____ to the market every morning.', options: ['go', 'goes', 'going', 'gone'], right: 1 },
  { id: 'p2', sentence: 'I ____ here since 2020.', options: ['live', 'lived', 'have lived', 'living'], right: 2 },
  { id: 'p3', sentence: 'They ____ the report before the meeting.', options: ['finish', 'finished', 'finishing', 'finishes'], right: 1 },
];
const TOTAL = 15;

export function Placement() {
  const { t, lang } = useI18n();
  const p = t.placement;
  const loc = useLocation();
  /* L12 صار وضعًا داخل L11 كما في 12-SITE-IA: نفس السطح، تبديل بين الاختبار وبين تحديد المستوى. */
  const [mode, setMode] = useState<'hub' | 'level'>(loc.search.includes('mode=level') ? 'level' : 'hub');
  /* الاختبار بيتحفظ وهو شغال: قفل الصفحة أو الخروج منها ما يضيّعش إجابة، والرجوع بيكمّل من نفس السؤال. */
  const SNAP = 'luxa-leveltest-run';
  const snap = (() => {
    try {
      const raw = window.localStorage.getItem(SNAP);
      return raw
        ? (JSON.parse(raw) as { step: number; idx: number; right: number; answered: number; done: boolean; times: number[] })
        : null;
    } catch {
      return null;
    }
  })();
  const [idx, setIdx] = useState(snap?.idx ?? 0);
  const [step, setStep] = useState(snap?.step ?? 0);
  const [picked, setPicked] = useState<number | null>(null);
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const item = ITEMS[idx];
  /* نتيجة مفهومة: عدد الصحيح من اللي أجابه، ومنه وحدة البداية — بلا رموز. */
  const [right, setRight] = useState(snap?.right ?? 0);
  const [answered, setAnswered] = useState(snap?.answered ?? 0);
  const [done, setDone] = useState(snap?.done ?? false);
  /* زمن كل إجابة مقيس فعلًا: منه يتقدّر المتبقي، ومنه يبان إن الاختبار تكيّفي. */
  const [times, setTimes] = useState<number[]>(snap?.times ?? []);
  const openedAt = useRef(Date.now());
  useEffect(() => {
    try {
      window.localStorage.setItem(SNAP, JSON.stringify({ step, idx, right, answered, done, times, total: TOTAL }));
    } catch {
      /* storage unavailable */
    }
  }, [step, idx, right, answered, done, times]);
  const pace = times.length >= 2 ? times.reduce((a, b) => a + b, 0) / times.length : 0;
  const remainingMin = pace ? Math.max(1, Math.round(((TOTAL - step) * pace) / 60)) : 0;
  const [history, setHistory] = useStored<{ at: string; unit: number; right: number; answered: number; manual?: boolean }[]>(
    'luxa-placements',
    [],
  );
  const unitOf = (r: number, a: number) => Math.min(5, Math.max(1, 1 + Math.floor((r / Math.max(a, 1)) * 4)));
  /* المستوى المعروض هو آخر سطر في السجل، فالتغيير اليدوي بينعكس على نفس الكارت. */
  const last = history[0];
  const level = last ? last.unit : null;
  /* أرقام الوحدات من واحد لخمسة تتكتب بالكلمات: ٥ في خط الواجهة بيتقري صفر. */
  const uWord = (u: number): string => (p.unitWords && p.unitWords[u - 1]) || num(u, lang);
  const showCard = level !== null && (done || step === 0);

  const choose = (i: number) => {
    if (picked !== null || done) return;
    setPicked(i);
    const wasRight = i === item.right;
    const nextRight = right + (wasRight ? 1 : 0);
    const nextAnswered = answered + 1;
    setRight(nextRight);
    setAnswered(nextAnswered);
    setTimes((ts) => [...ts, Math.max(1, Math.round((Date.now() - openedAt.current) / 1000))]);
    openedAt.current = Date.now();
    window.setTimeout(() => {
      if (step + 1 >= TOTAL) {
        const unit = unitOf(nextRight, nextAnswered);
        setStep(TOTAL);
        setDone(true);
        setHistory([{ at: new Date().toISOString(), unit, right: nextRight, answered: nextAnswered }, ...history].slice(0, 3));
        setPicked(null);
        return;
      }
      setStep((s) => Math.min(TOTAL, s + 1));
      /* السؤال التالي يتبع الإجابة: صح يرفع الصعوبة، غلط يرجّع خطوة. */
      setIdx((v) => (wasRight ? Math.min(ITEMS.length - 1, v + 1) : Math.max(0, v - 1)));
      setPicked(null);
    }, 650);
  };

  return (
    <Shell path="/placement" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{mode === 'level' ? t.levelTest.title : p.title}</h1>}>
      <ul className="m-0 mb-3 grid list-none grid-cols-2 gap-2 p-0">
        {[
          { key: 'hub' as const, label: p.title },
          { key: 'level' as const, label: t.levelTest.title },
        ].map((m) => (
          <li key={m.key}>
            <button
              type="button"
              aria-pressed={mode === m.key}
              onClick={() => setMode(m.key)}
              className={
                'h-10 w-full rounded-[10px] px-2 text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
                (mode === m.key ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface text-ink2')
              }
            >
              {m.label}
            </button>
          </li>
        ))}
      </ul>

      {mode === 'level' ? <LevelTest embedded /> : (
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[1fr_260px] lg:items-start lg:gap-5">
        <div className="flex flex-col gap-3">
          <header className="flex flex-col items-end gap-1 pt-1">
            <Eyebrow ar="" en={p.kicker} />
            <span className="mt-0.5 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
              {level === null ? p.subtitle : p.subtitleSet.replace('{u}', num(level, lang))}
            </span>
          </header>

          {done ? null : (
          <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">
              {Math.min(step, TOTAL) === 0 ? zero(lang).notStarted : ofCount(Math.min(step, TOTAL), TOTAL, lang)}
            </span>
            <span className="rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2">{p.roundChip}</span>
          </div>

          <div className="flex h-1 w-full overflow-hidden rounded-full bg-surface2">
            <div className="h-full rounded-full bg-goldgrad" style={{ width: (step / TOTAL) * 100 + '%' }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
              {pace ? p.remaining.replace('{n}', num(remainingMin, lang)) : p.remainingNone}
            </span>
            <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{p.adaptive}</span>
          </div>

          <section className="rounded-[12px] border border-line bg-surface px-3.5 py-4">
            <span className="block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{p.prompt}</span>
            <p className="m-0 mt-2 text-center text-[calc(12.5px*var(--ui-scale,1))] leading-[1.9] text-ink" dir="ltr">
              {item.sentence}
            </p>
          </section>

          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {item.options.map((opt, i) => (
              <li key={opt}>
                <button
                  type="button"
                  onClick={() => choose(i)}
                  aria-pressed={picked === i}
                  className={
                    'flex h-11 w-full items-center justify-start gap-2.5 rounded-[10px] border px-3 text-start ' +
                    (picked === i ? 'border-gold bg-gold/10' : 'border-line bg-surface')
                  }
                >
                  <span
                    className={
                      'grid h-5 w-5 flex-none place-items-center rounded-full text-[calc(9.5px*var(--ui-scale,1))] font-bold ' +
                      (picked === i ? 'bg-goldgrad text-goldInk' : 'border border-line text-ink3')
                    }
                  >
                    {optMark(i, lang)}
                  </span>
                  <span className="text-[calc(12px*var(--ui-scale,1))] font-semibold text-ink" dir="ltr">
                    {opt}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          </>
          )}

          {showCard && last ? (
            <section className="rounded-[12px] border border-gold/40 bg-gold/[0.08] px-3.5 py-3">
              <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{p.resultTitle}</h2>
              <b className="mt-1 block text-[calc(14px*var(--ui-scale,1))] font-bold text-goldBright">
                {p.resultStart.replace('{u}', uWord(last.unit))}
                <span className="ms-2 rounded-full border border-gold/40 px-2 py-0.5 align-middle text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink2">
                  {last.manual ? p.manualChip : p.measureChip}
                </span>
              </b>
              <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink2">
                {last.manual
                  ? p.manualWhy.replace('{u}', uWord(last.unit))
                  : p.resultWhy
                      .replace('{r}', num(last.right, lang))
                      .replace('{a}', num(last.answered, lang))
                      .replace('{u}', uWord(last.unit))}
              </p>
              <Link
                to="/lesson"
                className="mt-2 grid h-10 place-items-center rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk"
              >
                {p.resultCta.replace('{u}', uWord(last.unit))}
              </Link>
            </section>
          ) : null}

          <div className="flex flex-col gap-2 rounded-[12px] border border-line bg-surface px-3.5 py-3">
            <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{p.manualTitle}</b>
            <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{p.manualNote}</span>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((u) => (
                <button
                  key={u}
                  type="button"
                  data-manual={u}
                  onClick={() => {
                    setHistory([{ at: new Date().toISOString(), unit: u, right: 0, answered: 0, manual: true }, ...history].slice(0, 3));
                    say(p.manualDone.replace('{u}', uWord(u)));
                  }}
                  className={
                    'h-9 rounded-[9px] border text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                    (level === u && last?.manual ? 'border-gold bg-gold/15 text-goldBright' : 'border-line bg-surface2 text-ink2')
                  }
                >
                  {p.unitWord.replace('{u}', uWord(u))}
                </button>
              ))}
            </div>
            {history.length > 0 ? (
              <>
                <b className="mt-1 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{p.historyTitle}</b>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {history.map((h) => (
                    <li key={h.at} className="flex items-baseline justify-between gap-2 text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                      <span>{p.unitWord.replace('{u}', uWord(h.unit))}</span>
                      <span>
                        {h.manual ? p.manualChip : p.measureChip} ·{' '}
                        {new Date(h.at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' })}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <button
              type="button"
              data-remeasure
              onClick={() => {
                setDone(false);
                setStep(0);
                setIdx(0);
                setRight(0);
                setAnswered(0);
                setTimes([]);
                setPicked(null);
                openedAt.current = Date.now();
                say(p.againToast);
              }}
              className="h-10 w-full rounded-[10px] border border-line bg-surface2 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
            >
              {p.again}
            </button>
          </div>


          <button
            type="button"
            onClick={() => say(p.easierToast)}
            className="h-11 w-full rounded-[10px] border border-line bg-surface text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
          >
            {p.easier}
          </button>
        </div>

        <section className="hidden rounded-[12px] border border-line bg-surface px-3.5 py-3 lg:block">
          <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{p.about.title}</h2>
          <ul className="m-0 mt-1 flex list-none flex-col p-0">
            <li className="flex items-center justify-between gap-3 py-2">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{p.about.round}</span>
              <b className="text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">
                3 {p.about.of} 3
              </b>
            </li>
            <li className="flex items-center justify-between gap-3 py-2">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{p.about.left}</span>
              <b className="text-[calc(11px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                {num(TOTAL - step, lang)}
              </b>
            </li>
            <li className="flex items-center justify-between gap-3 py-2">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{p.about.time}</span>
              <b className="text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">
                4 {p.about.minutes}
              </b>
            </li>
          </ul>
          <p className="m-0 mt-1 text-[calc(9.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{p.about.note}</p>
        </section>
      </div>
      )}
      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/level-test', icon: 'grad', label: t.levelTest.title },
            { to: '/daily-assessment', icon: 'calendar', label: t.daily.title },
            { to: '/learn', icon: 'book', label: t.learn.title },
        ]}
      />
    </Shell>
  );
}
