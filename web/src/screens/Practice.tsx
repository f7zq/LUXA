import { useLocation, useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { SuggestNote } from '../ui/LiveNumbers';
import { count, num } from '../lib/numbers';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { Questions } from './Questions';
import { useEffect, useState } from 'react';
import { useStored } from '../lib/useStored';

/* 62 · 63 — /practice. مركز التدريب: تبويبات المسارات، اقتراح اليوم، الكلمات المحتاجة مراجعة،
   المهارة الناقصة، وتحديات إضافية على الشاشة الكبيرة. الكلمات والنِسب بيانات في الملف، مش في القاموس. */

export function Practice() {
  const { t, lang } = useI18n();
  const p = t.practice;
  const nav = useNavigate();
  const loc = useLocation();
  const { s } = useStore();
  const listenBest = s.gameBest.listening ?? 0;
  /* The word the reader just finished on the lesson screen is the one this screen opens on. */
  const arrived = (loc.state as { word?: string } | null)?.word ?? '';
  /* L9 صار وضعًا داخل L8 كما في 12-SITE-IA: نفس السطح، تبديل بين مركز التدريب والأسئلة. */
  const [mode, setMode] = useState<'hub' | 'questions'>(loc.search.includes('mode=questions') ? 'questions' : 'hub');
  const mine = [...s.wordsLearned, ...s.wordsSkipped].filter((w, k, all) => all.findIndex((x) => x.word === w.word) === k);
  /* the list is the reader's own words; this build tracks no mastery figure, so none is shown */
  const rows = mine.map((w) => ({ id: 'mine-' + w.word, word: w.word }));
  /* سبب الاقتراح: أخطاء القارئ نفسه، مش جملة عامة. */
  const missed = s.mistakes.filter((w, k, all) => all.findIndex((x) => x.word === w.word) === k);
  /* سبب الاقتراح يتسجّل مرة في اليوم، فيرجع القارئ له بعدين بدل ما يظهر لحظة الاقتراح ويختفي. */
  const [log, setLog] = useStored<{ at: string; words: string[] }[]>('luxa-suggest-log', []);
  useEffect(() => {
    if (missed.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    if (log[0] && log[0].at.slice(0, 10) === today) return;
    setLog([{ at: new Date().toISOString(), words: Array.from(new Set(missed.map((w) => w.word))).slice(0, 4) }, ...log].slice(0, 10));
  }, [missed, log, setLog]);

  return (
    <Shell
      path="/practice"
      head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{p.title}</h1>}
    >
      <div className="flex flex-col gap-3">
        <Eyebrow ar={p.kickerAr} en="" />

        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 lg:grid-cols-5">
          {p.tabs.map((tab, i) => (
            <li key={tab.id}>
              <button
                type="button"
                onClick={() => {
                  setMode('hub');
                  nav(tab.to);
                }}
                className={
                  'h-10 w-full rounded-[10px] px-2 text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
                  (i === 0 && mode === 'hub' ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface text-ink2')
                }
              >
                {tab.label}
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              aria-pressed={mode === 'questions'}
              onClick={() => setMode('questions')}
              className={
                'h-10 w-full rounded-[10px] px-2 text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
                (mode === 'questions' ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface text-ink2')
              }
            >
              {t.questions.title}
            </button>
          </li>
        </ul>

        {mode === 'questions' ? <Questions embedded /> : (

        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start">
          <section className="order-1 rounded-[12px] border border-line bg-surface p-3.5">
            <div className="flex items-start justify-between gap-2">
              <span className="flex flex-col gap-0.5">
                <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{p.suggest.title}</b>
                <span className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.75] text-ink3"><SuggestNote /></span>
              </span>
            </div>
            {/* سبب الاقتراح مرئي: الكلمات التي أخطأ فيها القارئ نفسه، والجلسة تُبنى منها بضغطة. */}
            {missed.length > 0 ? (
              <>
                <p className="m-0 mt-2 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">
                  {p.suggest.reasonFmt.replace('{n}', count(missed.length, lang, p.suggest.wordForms))}
                </p>
                <ul className="m-0 mt-1.5 flex list-none flex-wrap gap-1.5 p-0">
                  {missed.slice(0, 4).map((w) => (
                    <li
                      key={w.word}
                      className="rounded-full border border-line bg-surface2 px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2"
                      dir="ltr"
                    >
                      {w.word}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <button
              type="button"
              onClick={() => nav('/review')}
              className="mt-2.5 h-10 w-full rounded-[10px] bg-goldgrad text-[calc(12px*var(--ui-scale,1))] font-bold text-goldInk"
            >
              {p.suggest.cta}
            </button>
            {log.length > 0 ? (
              <>
                <p className="m-0 mt-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2">{p.suggest.logTitle}</p>
                <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
                  {log.slice(0, 3).map((row) => (
                    <li key={row.at} className="flex items-baseline justify-between gap-2 text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                      <span className="truncate" dir="ltr">
                        {row.words.join(' · ')}
                      </span>
                      <span className="flex-none">
                        {new Date(row.at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' })}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>

          <section className="order-3 rounded-[12px] border border-line bg-surface p-3.5 lg:order-2">
            <div className="flex items-start justify-between gap-2">
              <span className="flex-none rounded-full border border-gold/50 px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                {p.skill.chip}
              </span>
              <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{p.skill.title}</b>
            </div>
            {/* The bar and the number are the reader's own best in the listening game, not a fixed share: an empty
                account shows nothing earned yet instead of a made-up percentage. */}
            <div className="mt-2 flex h-1 w-full overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full bg-goldgrad" style={{ width: Math.min(100, listenBest) + '%' }} />
            </div>
            <p className="m-0 mt-2 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">
              {p.skill.note} {listenBest > 0 ? `${p.skill.bestFmt.replace('{n}', num(listenBest, lang))}` : p.skill.noneYet}
            </p>
            <button
              type="button"
              onClick={() => nav('/games?play=listening')}
              className="mt-2.5 h-10 w-full rounded-[10px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
            >
              {p.skill.cta}
            </button>
          </section>

          <section className="order-2 rounded-[12px] border border-line bg-surface px-3.5 py-3 lg:order-3">
            <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{p.words.title}</h2>
            <ul className="m-0 mt-1 flex list-none flex-col p-0">
              {rows.length === 0 ? (
                <li className="py-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{p.words.empty}</li>
              ) : null}
              {rows.map((w) => (
                <li
                  key={w.id}
                  className={
                    'flex items-center justify-between gap-3 rounded-[8px] py-2 ' +
                    (w.word === arrived ? 'bg-gold/[0.08] px-2' : '')
                  }
                >
                  <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                    {w.word}
                  </b>
                </li>
              ))}
            </ul>
            {/* With nothing to practise there is no button at all: the line above already says why. */}
            {rows.length === 0 ? null : (
              <button
                type="button"
                onClick={() => nav('/flashcards')}
                className="mt-1 h-11 w-full rounded-[10px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
              >
                {p.words.cta}
              </button>
            )}
          </section>

          <section className="order-5 rounded-[12px] border border-line bg-surface px-3.5 py-3 lg:order-4">
            <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{p.schedule.title}</h2>
            <p className="m-0 mt-1 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{p.schedule.note}</p>
            <ul className="m-0 mt-1.5 flex list-none flex-col gap-1.5 p-0">
              {p.schedule.rows.map((row) => (
                <li key={row.id} className="rounded-[10px] border border-line bg-surface2/40 px-2.5 py-2">
                  <b className="block text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">{row.label}</b>
                  <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{row.effect}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="order-4 hidden rounded-[12px] border border-line bg-surface px-3.5 py-3 lg:block">
            <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{p.extra.title}</h2>
            <ul className="m-0 mt-1.5 flex list-none flex-col gap-2 p-0">
              {p.extra.rows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => nav(row.to)}
                    className="h-10 w-full rounded-[10px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
                  >
                    {row.label}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
        )}
      </div>
      <NextSteps
        rows={[
            { to: '/review', icon: 'book', label: t.review.title },
            { to: '/questions', icon: 'quote', label: t.questions.title },
            { to: '/mistakes', icon: 'flag', label: t.mistakes.title },
        ]}
      />
    </Shell>
  );
}
