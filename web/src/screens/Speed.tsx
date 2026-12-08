import { useEffect, useState } from 'react';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { MediaCard } from './trainParts';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';

/* 60 · 61 — /speed. تحدي السرعة: مؤقت، كلمة، أربع اختيارات، وإحصاءات الجلسة.
   الكلمات والاختيارات والأرقام بيانات في الملف، مش في القاموس. */

const ROUNDS = [
  {
    word: 'seldom',
    phonetic: '/ˈsel.dəm/',
    options: [
      { id: 'o1', ar: 'نادرًا', en: 'rarely', right: true },
      { id: 'o2', ar: 'دافئًا', en: 'warmly', right: false },
      { id: 'o3', ar: 'عاليًا', en: 'loudly', right: false },
      { id: 'o4', ar: 'أبدًا', en: 'never', right: false },
    ],
  },
  {
    word: 'unless',
    phonetic: '/ənˈles/',
    options: [
      { id: 'o1', ar: 'إلا إذا', en: 'except if', right: true },
      { id: 'o2', ar: 'بينما', en: 'while', right: false },
      { id: 'o3', ar: 'لأن', en: 'because', right: false },
      { id: 'o4', ar: 'رغم أن', en: 'although', right: false },
    ],
  },
];

export function Speed() {
  const { t, lang } = useI18n();
  const s = t.speed;
  const [left, setLeft] = useState(42);
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (paused || left <= 0) return;
    const id = window.setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left, paused]);

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 1600);
  };

  const card = ROUNDS[round % ROUNDS.length];

  const pick = (id: string, right: boolean) => {
    if (paused) return;
    setPicked(id);
    say(right ? s.correct : s.wrong);
    window.setTimeout(() => {
      setPicked(null);
      setRound((v) => (v + 1) % 20);
    }, 550);
  };

  return (
    <Shell path="/speed" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{s.title}</h1>}>
      <div className="flex flex-col gap-3">
        <header className="flex flex-col gap-1 pt-1">
          <Eyebrow ar="" en={s.kicker} />
          <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{s.sub}</p>
        </header>

        <div className="flex items-center justify-between gap-3">
          <span className="flex items-baseline gap-1">
            <b className="text-[calc(20px*var(--ui-scale,1))] font-bold text-goldBright" dir="ltr">
              {left}
            </b>
            <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{s.seconds}</span>
          </span>
          <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2" dir="ltr">
            {round + 7} / 20
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface2">
          <div className="h-full rounded-full bg-goldgrad transition-[width]" style={{ width: ((round + 7) / 20) * 100 + '%' }} />
        </div>

        <MediaCard src="/images/word.jpg" word={card.word} phonetic={card.phonetic} onPlay={() => say(card.word)} playLabel={s.title} />

        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {card.options.map((opt, i) => {
            const on = picked === opt.id;
            return (
              <li key={opt.id}>
                <button
                  type="button"
                  onClick={() => pick(opt.id, opt.right)}
                  className={
                    'flex w-full items-center gap-3 rounded-[11px] border px-3 py-3 text-start transition-colors ' +
                    (on ? 'border-gold bg-gold/10' : 'border-line bg-surface')
                  }
                >
                  <span className="min-w-0 flex-1 text-[calc(12px*var(--ui-scale,1))] font-semibold text-ink">{lang === 'ar' ? opt.ar : opt.en}</span>
                  <span
                    className={
                      'grid h-6 w-6 flex-none place-items-center rounded-full border text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                      (on ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line text-ink3')
                    }
                  >
                    {i + 1}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
          {[
            { id: 's1', value: '5', label: s.series },
            { id: 's2', value: '1.2s', label: s.fastest },
            { id: 's3', value: '86%', label: s.accuracy },
          ].map((cell) => (
            <li key={cell.id} className="flex flex-col items-center gap-0.5 rounded-[11px] border border-line bg-surface py-2">
              <b className="text-[calc(13px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                {cell.value}
              </b>
              <span className="text-[calc(9px*var(--ui-scale,1))] text-ink3">{cell.label}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={() => setPaused((v) => !v)}
          className="h-11 w-full rounded-[11px] border border-line bg-surface2 text-[calc(12px*var(--ui-scale,1))] font-semibold text-ink2"
        >
          {paused ? s.resume : s.pause}
        </button>
      </div>

      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/flashcards', icon: 'layers', label: t.flashcards.title },
            { to: '/review', icon: 'book', label: t.review.title },
            { to: '/mistakes', icon: 'flag', label: t.mistakes.title },
        ]}
      />
    </Shell>
  );
}
