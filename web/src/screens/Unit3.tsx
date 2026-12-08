import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';

/* 74 · 75 — /unit/3. صفحة الوحدة: أنشطتها الأربعة بحالتها، اختبار الوحدة، ومفردات الوحدة.
   الأرقام والكلمات نفسها بيانات في الملف ده، مش في القاموس، فمابتمرّش على الترجمة. */

const WORDS = [
  { en: 'so', ar: 'لذلك', gloss: 'therefore' },
  { en: 'because', ar: 'لأن', gloss: 'for that reason' },
  { en: 'but', ar: 'لكن', gloss: 'however' },
  { en: 'and', ar: 'و', gloss: 'plus' },
  { en: 'unless', ar: 'إلا إذا', gloss: 'except if' },
  { en: 'however', ar: 'لكن مع ذلك', gloss: 'nevertheless' },
  { en: 'while', ar: 'بينما', gloss: 'at the same time as' },
  { en: 'although', ar: 'رغم أن', gloss: 'even though' },
];

export function Unit3() {
  const { t, lang } = useI18n();
  const u = t.unit;
  const nav = useNavigate();
  const [toast, setToast] = useState<string | null>(null);

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 2400);
  };

  return (
    <Shell path="/unit/3" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{u.title}</h1>}>
      <div className="flex flex-col gap-3">
        <Eyebrow ar="" en={u.kicker} />

        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start">
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {u.lessons.map((lesson) => {
            const done = lesson.state === 'done';
            const next = lesson.state === 'next';
            return (
              <li key={lesson.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (lesson.state === 'locked') say(u.lockedToast);
                    else {
                      say(u.open);
                      nav('/learn');
                    }
                  }}
                  className="flex w-full items-center gap-3 rounded-[12px] border border-line bg-surface px-3 py-3 text-start"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <b className={'text-[calc(12.5px*var(--ui-scale,1))] font-bold ' + (lesson.state === 'locked' ? 'text-ink2' : 'text-ink')}>
                      {lesson.title}
                    </b>
                    <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{lesson.meta}</span>
                  </span>
                  <span
                    className={
                      'flex-none rounded-full border px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                      (next
                        ? 'border-gold bg-gold/15 text-goldBright'
                        : done
                          ? 'border-line text-ink2'
                          : 'border-dashed border-line text-ink3')
                    }
                  >
                    {lesson.chip}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <section className="rounded-[12px] border border-line bg-surface p-3.5">
          <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{u.test.title}</h2>
          <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{u.test.note}</p>
          <button
            type="button"
            onClick={() => say(u.test.locked)}
            className="mt-2.5 h-10 w-full rounded-[10px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
          >
            {u.test.cta}
          </button>
        </section>
        </div>

        <section className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{u.words.title}</h2>
            <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{u.words.kicker}</span>
          </div>
          <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 lg:grid-cols-4">
            {WORDS.map((w) => (
              <li key={w.en} className="flex flex-col gap-0.5 rounded-[11px] border border-line bg-surface px-3 py-2.5">
                <b className="text-[calc(13px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                  {w.en}
                </b>
                <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{lang === 'ar' ? w.ar : w.gloss}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/lesson', icon: 'book', label: t.lesson.title },
            { to: '/review', icon: 'layers', label: t.review.title },
            { to: '/dictionary', icon: 'search', label: t.dictionary.title },
        ]}
      />
    </Shell>
  );
}
