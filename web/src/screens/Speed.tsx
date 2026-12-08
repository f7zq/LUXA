import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { num, optMark } from '../lib/numbers';
import { ofCount, pct } from '../lib/numbers';
import { MediaCard } from './trainParts';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { zero } from '../lib/zero';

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
  const [left, setLeft] = useState(60);
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  /* The three cells are the session's own numbers: they start empty and move with every answer. */
  const [answers, setAnswers] = useState<{ right: boolean; ms: number; word: string }[]>([]);
  /* بلا مؤقت: بديل لمن لا يريد ضغط الساعة، الجولة بتمشي على عدد الكلمات بس. */
  const [timed, setTimed] = useState(true);
  const [shownAt, setShownAt] = useState(() => Date.now());
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (paused || left <= 0 || timed === false) return;
    const id = window.setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left, paused, timed]);

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 1600);
  };

  const card = ROUNDS[round % ROUNDS.length];
  const over = timed ? left <= 0 : round >= 20;

  const pick = (id: string, right: boolean) => {
    if (paused || left <= 0) return;
    setPicked(id);
    setAnswers((rows) => [...rows, { right, ms: Date.now() - shownAt, word: card.word }]);
    say(right ? s.correct : s.wrong);
    window.setTimeout(() => {
      setPicked(null);
      setRound((v) => v + 1);
      setShownAt(Date.now());
    }, 550);
  };

  const answered = answers.length;
  /* The series is the longest run of right answers in this session, counted from the answers themselves. */
  const best = answers.reduce((acc, a) => {
    const run = a.right ? acc.run + 1 : 0;
    return { run, best: Math.max(acc.best, run) };
  }, { run: 0, best: 0 }).best;
  const right = answers.filter((a) => a.right).length;
  const fastest = answered ? Math.min(...answers.map((a) => a.ms)) / 1000 : null;
  /* أبطأ الكلمات في الجولة نفسها: من زمن كل إجابة سجّله التحدي، مش من رقم ثابت. */
  const slowest = [...answers].sort((a, b) => b.ms - a.ms).slice(0, 3);
  const restart = () => {
    setLeft(60);
    setRound(0);
    setAnswers([]);
    setPaused(false);
    setShownAt(Date.now());
  };

  return (
    <Shell path="/speed" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{s.title}</h1>}>
      <div className="flex flex-col gap-3">
        <header className="flex flex-col gap-1 pt-1">
          <Eyebrow ar="" en={s.kicker} />
          <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{s.sub}</p>
        </header>

        {/* قاعدة الاحتساب معلنة قبل الجولة، لا بعد نتيجتها. */}
        <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
          <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{s.ruleTitle}</h2>
          <ul className="m-0 mt-1.5 flex list-none flex-col gap-1 p-0">
            {s.ruleRows.map((row) => (
              <li key={row} className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">
                {row}
              </li>
            ))}
          </ul>
        </section>

        <div className="flex items-center justify-between gap-3">
          <span className="flex items-baseline gap-1">
            <b className="text-[calc(20px*var(--ui-scale,1))] font-bold text-goldBright" dir="ltr">
              {timed ? num(left, lang) : '∞'}
            </b>
            <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{timed ? s.seconds : s.untimedShort}</span>
          </span>
          <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">
            {round === 0 ? zero(lang).notStarted : ofCount(Math.min(round, 20), 20, lang)}
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface2">
          <div className="h-full rounded-full bg-goldgrad transition-[width]" style={{ width: (Math.min(round, 20) / 20) * 100 + '%' }} />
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
                    {optMark(i, lang)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
          {[
            { id: 's1', value: answered ? num(best, lang) : '—', label: s.series },
            {
              id: 's2',
              value: fastest === null ? '—' : num(Math.round(fastest * 10) / 10, lang).replace('.', lang === 'ar' ? '٫' : '.') + ' ' + s.secShort,
              label: s.fastest,
            },
            { id: 's3', value: answered ? pct(Math.round((right / answered) * 100), lang) : '—', label: s.accuracy },
          ].map((cell) => (
            <li key={cell.id} className="flex flex-col items-center gap-0.5 rounded-[11px] border border-line bg-surface py-2">
              <b className="text-[calc(13px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                {cell.value}
              </b>
              <span className="text-[calc(9px*var(--ui-scale,1))] text-ink3">{cell.label}</span>
            </li>
          ))}
        </ul>

        {toast ? (
          <p data-feedback className="m-0 text-center text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">{toast}</p>
        ) : null}

        {over ? (
          <section className="rounded-[12px] border border-gold/40 bg-gold/[0.08] px-3.5 py-3">
            <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{s.resultTitle}</h2>
            {slowest.length === 0 ? (
              <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{s.resultEmpty}</p>
            ) : (
              <>
                <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{s.resultNote}</p>
                <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
                  {slowest.map((a) => (
                    <li key={a.word} className="flex items-baseline justify-between gap-2">
                      <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">{a.word}</b>
                      <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3" dir="ltr">
                        {num(Math.round(a.ms / 100) / 10, lang).replace('.', lang === 'ar' ? '٫' : '.') + ' ' + s.secShort}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/practice"
                  className="mt-2 grid h-10 place-items-center rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk"
                >
                  {s.practiceCta}
                </Link>
              </>
            )}
          </section>
        ) : null}

        {over ? (
          <button
            type="button"
            onClick={restart}
            className="h-11 w-full rounded-[11px] bg-goldgrad text-[calc(12px*var(--ui-scale,1))] font-bold text-goldInk"
          >
            {s.again}
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              className="h-11 w-full rounded-[11px] border border-line bg-surface2 text-[calc(12px*var(--ui-scale,1))] font-semibold text-ink2"
            >
              {paused ? s.resume : s.pause}
            </button>
            <button
              type="button"
              data-untimed
              onClick={() => setTimed((v) => !v)}
              className="h-10 w-full rounded-[11px] border border-dashed border-line text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink3"
            >
              {timed ? s.toUntimed : s.toTimed}
            </button>
            <p className="m-0 text-center text-[calc(9.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{s.untimedNote}</p>
          </div>
        )}
      </div>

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
