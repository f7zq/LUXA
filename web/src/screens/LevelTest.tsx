import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { Toast } from '../ui/Toast';
import { useI18n } from '../i18n';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { ofCount, pct, num } from '../lib/numbers';
import { Link } from 'react-router-dom';
import { LatinText } from '../ui/Latin';

/* 70 · 71 — /level-test. قائمة وحدات المستوى الحالي بحالة كل وحدة، وكارت يفتح اختبار المستوى،
   وتفاصيل الاختبار على الديسكتوب. أسماء الوحدات والمستويات بيانات في الملف، مش في القاموس. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

const LEVEL = 'A2';
const NEXT = 'B1';
const QUESTIONS = 20;
const MINUTES = 25;

const UNITS = [
  { id: 'u1', n: 1, ar: 'التحيات', en: 'Greetings', done: true },
  { id: 'u2', n: 2, ar: 'العائلة', en: 'Family', done: true },
  { id: 'u3', n: 3, ar: 'الحياة اليومية', en: 'Daily life', done: true },
  { id: 'u4', n: 4, ar: 'العمل', en: 'Work', done: true },
  { id: 'u5', n: 5, ar: 'السفر', en: 'Travel', done: true },
  { id: 'u6', n: 6, ar: 'الصحة', en: 'Health', done: false },
];
const DONE = UNITS.filter((u) => u.done).length;

export function LevelTest({ embedded = false }: { embedded?: boolean } = {}) {
  const { t, lang } = useI18n();
  const l = t.levelTest;
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };

  /* الاختبار الموقوف: الشاشة بتقرأ حالته المحفوظة وتقول من فين هيكمّل، بدل ما تبدو كأن مفيش اختبار بدأ. */
  const paused = (() => {
    try {
      const raw = window.localStorage.getItem('luxa-leveltest-run');
      if (!raw) return null;
      const s = JSON.parse(raw) as { step: number; done: boolean; total?: number };
      return s && !s.done && s.step > 0 ? s : null;
    } catch {
      return null;
    }
  })();
  /* الأعداد مع الاسم المعدود: واحد مفرد، اثنان مثنى، ٣-١٠ جمع، ١١+ مفرد. */
  const leftText = (n: number) =>
    lang === 'ar'
      ? n === 1
        ? 'وحدة واحدة'
        : n === 2
          ? 'وحدتين'
          : n <= 10
            ? `${num(n, lang)} وحدات`
            : `${num(n, lang)} وحدة`
      : n === 1
        ? 'one unit'
        : `${n} units`;
  const facts = [
    { id: 'f1', label: l.questions, value: fill(l.questionValue, { n: QUESTIONS }) },
    { id: 'f2', label: l.minutes, value: fill(l.minuteValue, { n: MINUTES }) },
    { id: 'f3', label: l.pass, value: pct(80, lang) },
  ];

  const inner = (
    <>
      <div className="flex flex-col gap-3 lg:gap-4">
        <Eyebrow ar="" en={l.kicker} />
        <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.85] text-ink3">{l.adaptive}</p>

        {paused ? (
          <section className="rounded-[12px] border border-gold/40 bg-gold/[0.08] px-3.5 py-3">
            <b className="block text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{l.resumeTitle}</b>
            <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">
              {fill(l.resumeBody, { n: num(paused.step, lang), total: num(paused.total ?? QUESTIONS, lang) })}
            </p>
            <Link
              to="/placement"
              data-resume
              className="mt-2 grid h-10 place-items-center rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk"
            >
              {fill(l.resumeCta, { n: num(paused.step + 1, lang) })}
            </Link>
          </section>
        ) : null}

        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
          <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
            <div className="flex items-center justify-between gap-3 pb-1">
              <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">
                {l.level} {LEVEL}
              </b>
              <span className="rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2" dir="ltr">
                {ofCount(DONE, UNITS.length, lang, true)}
              </span>
            </div>
            <ul className="m-0 flex list-none flex-col p-0">
              {UNITS.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 border-t border-line py-2.5">
                  <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">
                    {l.unit} {u.n} · {lang === 'ar' ? u.ar : u.en}
                  </span>
                  {u.done ? (
                    <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-1 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright">
                      {l.done}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => say(l.lockedToast)}
                      className="rounded-full border border-line px-2.5 py-1 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink3"
                    >
                      {l.pickUnit}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3.5">
            <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{l.ctaTitle}</h2>
            <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">
              <LatinText
                text={
                  DONE >= UNITS.length
                    ? fill(l.ctaBody, { to: NEXT })
                    : fill(l.ctaBodyPending, { left: leftText(UNITS.length - DONE), to: NEXT })
                }
              />
            </p>
            <button
              type="button"
              onClick={() => say(l.startToast)}
              className="mt-3 h-11 w-full rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk"
            >
              {l.start}
            </button>
          </section>
        </div>

        <section className="hidden lg:block">
          <div className="flex items-center justify-between gap-3">
            <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{l.details}</h2>
            <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3" dir="ltr">
              {LEVEL} → {NEXT}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-3">
            {facts.map((f) => (
              <div key={f.id} className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
                <span className="block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{f.label}</span>
                <b className="mt-1 block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{f.value}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/placement', icon: 'grid', label: t.placement.title },
            { to: '/daily-assessment', icon: 'calendar', label: t.daily.title },
            { to: '/learn', icon: 'book', label: t.learn.title },
        ]}
      />
    </>
  );
  if (embedded) return inner;
  return (
    <Shell path="/level-test" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{l.title}</h1>}>
      {inner}
    </Shell>
  );
}
