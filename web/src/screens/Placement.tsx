import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { Toast } from '../ui/Toast';
import { useI18n } from '../i18n';
import { num } from '../lib/numbers';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { LevelTest } from './LevelTest';
import { useLocation } from 'react-router-dom';

/* 68 · 69 — /placement. اختبار تحديد المستوى: سؤال اختيار من متعدد بعدّاد جولة وشريط تقدم،
   وكل اختيار بيسجل ويعدّي للسؤال اللي بعده. الجمل والاختيارات بيانات إنجليزية في الملف. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

const ITEMS = [
  { id: 'p1', sentence: 'She ____ to the market every morning.', options: ['go', 'goes', 'going', 'gone'], right: 1 },
  { id: 'p2', sentence: 'I ____ here since 2020.', options: ['live', 'lived', 'have lived', 'living'], right: 2 },
  { id: 'p3', sentence: 'They ____ the report before the meeting.', options: ['finish', 'finished', 'finishing', 'finishes'], right: 1 },
];
const TOTAL = 15;
const START = 7;

export function Placement() {
  const { t, lang } = useI18n();
  const p = t.placement;
  const loc = useLocation();
  /* L12 صار وضعًا داخل L11 كما في 12-SITE-IA: نفس السطح، تبديل بين الاختبار وبين تحديد المستوى. */
  const [mode, setMode] = useState<'hub' | 'level'>(loc.search.includes('mode=level') ? 'level' : 'hub');
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState(START);
  const [picked, setPicked] = useState<number | null>(null);
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const item = ITEMS[idx];

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    window.setTimeout(() => {
      if (step >= TOTAL) {
        say(p.doneToast);
        setPicked(null);
        return;
      }
      setStep((s) => Math.min(TOTAL, s + 1));
      setIdx((v) => (v + 1) % ITEMS.length);
      setPicked(null);
    }, 650);
  };

  return (
    <Shell path="/placement" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{p.title}</h1>}>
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
            <span className="mt-0.5 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{p.subtitle}</span>
          </header>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2" dir="ltr">
              {fill(p.progress, { n: step })}
            </span>
            <span className="rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2">{p.roundChip}</span>
          </div>

          <div className="flex h-1 w-full overflow-hidden rounded-full bg-surface2">
            <div className="h-full rounded-full bg-goldgrad" style={{ width: (step / TOTAL) * 100 + '%' }} />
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
                    {num(i + 1, lang)}
                  </span>
                  <span className="text-[calc(12px*var(--ui-scale,1))] font-semibold text-ink" dir="ltr">
                    {opt}
                  </span>
                </button>
              </li>
            ))}
          </ul>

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
                {TOTAL - step}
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
