import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { TrainHead, MediaCard, RowsCard, TrainActions } from './trainParts';
import { REWARD, useStore } from '../store';
import { NextSteps } from '../ui/ScreenLinks';
import { speak } from '../lib/speech';
import { count } from '../lib/numbers';
import { Link } from 'react-router-dom';
import { useStored } from '../lib/useStored';
import { zero } from '../lib/zero';
import { FREE_LIMITS, readLimits, usedToday } from '../lib/limits';
import { kidsMode } from '../lib/kidsPlan';

/* 56 · 57 — /review. مراجعة اليوم: الكلمة، سبب ظهورها النهاردة، وزرارين بيحرّكوا الطابور.
   الكلمات والأرقام بيانات في الملف، مش في القاموس. */


export function Review() {
  const { t, lang } = useI18n();
  const r = t.review;
  /* الجولة تُستأنف من موضعها بعد الإغلاق: الموضع محفوظ على الجهاز لا في الذاكرة وحدها. */
  const [i, setI] = useStored<number>('luxa-rv-i', 0);
  const [toast, setToast] = useState<string | null>(null);
  const { s, missWord, addPoints, touch } = useStore();
  /* كم بطاقة نسيتها في هذه الجلسة: الرقم اللي بيحدّد طابور بكرة. */
  const [missedNow, setMissedNow] = useState(0);
  const limits = readLimits();
  const planKey = kidsMode(s) ? 'kids' : s.plan === 'plus' ? (s.planTerm === 'perMonth' ? 'm1' : s.planTerm === 'perTwoMonths' ? 'm2' : 'y1') : null;
  const capRaw = planKey ? limits[planKey].reviews : FREE_LIMITS.reviews;
  const cap = typeof capRaw === 'number' ? capRaw : null;
  const used = usedToday(s.pointLog, 'practice');
  /* The reader's own words come first: what they skipped or finished in the lesson is what today's review
     is made of. The sample cards stay behind them so the queue is never empty. */
  const own = [...s.wordsSkipped, ...s.wordsLearned].map((w) => ({ word: w.word, phonetic: w.phonetic, ar: w.ar, en: w.en }));
  const cards = own.filter((w, k, all) => all.findIndex((x) => x.word === w.word) === k);
  const card = cards[i % Math.max(cards.length, 1)];
  /* معاينة الطابور من بيانات القارئ نفسه: تجاوزها ولم يتعلمها = جديدة، أخطأ فيها = قيد التعلّم، والباقي مراجعة. */
  const learnedSet = new Set(s.wordsLearned.map((w) => w.word));
  const missSet = new Set(s.mistakes.map((w) => w.word));
  const skippedSet = new Set(s.wordsSkipped.map((w) => w.word));
  const newCount = cards.filter((c) => skippedSet.has(c.word) && !learnedSet.has(c.word) && !missSet.has(c.word)).length;
  const learnCount = cards.filter((c) => missSet.has(c.word)).length;
  const reviewCount = Math.max(cards.length - newCount - learnCount, 0);

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 2000);
  };

  /* A review session is the whole queue. Answering the last card finishes it and records one review; when the
     plan's day is full the queue stops on that card and the bar says why. */
  const next = (msg: string) => {
    const last = i + 1 >= cards.length;
    if (last && !addPoints(REWARD.practice, 'practice')) return;
    /* آخر بطاقة في الجولة تسجّل اليوم في السلسلة، فالسطر تحت الكارت بيقوله من غير ما يدّعي حاجة مش حاصلة. */
    if (last) touch();
    say(msg);
    setI((v) => (v + 1) % cards.length);
  };


  /* An account with no words yet gets a screen that says so and a way to start. A sample word would be reviewed
     as if the reader had learned it, and the count above it would be a number nothing stands behind. */
  if (cards.length === 0) {
    return (
      <Shell path="/review" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{r.title}</h1>}>
        <div className="card flex flex-col items-center gap-2 px-4 py-6 text-center">
          <b className="text-[calc(13px*var(--ui-scale,1))] font-bold text-ink">{r.empty.title}</b>
          <span className="text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink3">{r.empty.note}</span>
          <Link to="/learn" className="mt-1 grid h-10 w-full place-items-center rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk">
            {r.empty.learn}
          </Link>
          <Link to="/flashcards" className="grid h-10 w-full place-items-center rounded-[10px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2">
            {r.empty.cards}
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell path="/review" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{r.title}</h1>}>
      <div className="flex flex-col gap-3">
        <TrainHead kicker={r.kicker} index={i + 1} total={cards.length} />

        {i === 0 ? (
          <section className="card p-3.5">
            <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{r.queueTitle}</h2>
            <ul className="m-0 mt-2 grid list-none grid-cols-3 gap-2 p-0">
              {[
                { id: 'new', n: newCount, label: r.qNew },
                { id: 'learn', n: learnCount, label: r.qLearning },
                { id: 'review', n: reviewCount, label: r.qReview },
              ].map((x) => (
                <li key={x.id} className="rounded-[10px] border border-line bg-surface2/40 px-2 py-2 text-center">
                  <b className="block text-[calc(13px*var(--ui-scale,1))] font-bold text-ink">
                    {x.n === 0 ? zero(lang).none : count(x.n, lang, r.cardForms)}
                  </b>
                  <span className="mt-0.5 block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{x.label}</span>
                </li>
              ))}
            </ul>
            <p className="m-0 mt-1.5 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{r.queueNote}</p>
          </section>
        ) : null}

        <MediaCard src="/images/word.jpg" word={card.word} phonetic={card.phonetic} onPlay={() => speak(card.word)} playLabel={r.title} />
        <p className="m-0 text-center text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{lang === 'ar' ? card.ar : card.en}</p>

        {/* Only what the store knows: the word's due today, how many times it was missed, and the honest
            answer for a word that has no review behind it yet. */}
        <RowsCard
          title={r.question}
          kicker={count(cards.length, lang, {
            zero: 'بطاقة',
            one: 'بطاقة',
            two: 'بطاقتان',
            few: 'بطاقات',
            many: 'بطاقة',
            other: 'بطاقة',
          })}
          rows={[
            { id: 'last', label: r.rows[0].label, value: r.never },
            { id: 'miss', label: r.rows[1].label, value:
              s.mistakes.filter((m) => m.word === card.word).length === 0
                ? zero(lang).noMistake
                : count(s.mistakes.filter((m) => m.word === card.word).length, lang, {
                    zero: r.timesWord,
                    one: r.timesWord,
                    two: 'مرتين',
                    few: 'مرات',
                    many: r.timesWord,
                    other: r.timesWord,
                  }),
            },
            { id: 'due', label: r.rows[2].label, value: r.rows[2].value },
          ]}
        />

        {/* الحد اليومي والفاصل بأثر رقمي مباشر: كم بطاقة راجعتها، وكم واحدة تنتظر بكرة. */}
        <section className="card p-3.5">
          <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{r.limitsTitle}</h2>
          <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
            <li className="flex items-baseline justify-between gap-2">
              <span className="text-[calc(11px*var(--ui-scale,1))] text-ink2">{r.capLabel}</span>
              <b className="text-[calc(13.5px*var(--ui-scale,1))] font-bold text-ink">
                {cap === null ? r.capNone : count(cap, lang, r.cardForms)}
              </b>
            </li>
            <li className="flex items-baseline justify-between gap-2">
              <span className="text-[calc(11px*var(--ui-scale,1))] text-ink2">{r.usedLabel}</span>
              <b className="text-[calc(13.5px*var(--ui-scale,1))] font-bold text-ink">
                {used === 0 ? zero(lang).none : count(used, lang, r.cardForms)}
              </b>
            </li>
            <li className="flex items-baseline justify-between gap-2">
              <span className="text-[calc(11px*var(--ui-scale,1))] text-ink2">{r.tomorrowLabel}</span>
              <b className="text-[calc(13.5px*var(--ui-scale,1))] font-bold text-ink">
                {missedNow === 0 ? zero(lang).none : count(missedNow, lang, r.cardForms)}
              </b>
            </li>
          </ul>
          <p className="m-0 mt-1.5 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{r.limitsNote}</p>
        </section>

        <TrainActions
          left={{
            label: r.forgot,
            onClick: () => {
              missWord(card);
              setMissedNow((n) => n + 1);
              next(r.forgotToast);
            },
          }}
          right={{ label: r.keep, onClick: () => next(r.keepToast) }}
        />
        <p className="m-0 text-center text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">
          {s.streak === 0 ? r.streakNone : r.streakFmt.replace('{n}', count(s.streak, lang, r.dayForms))}
        </p>
        <p className="m-0 text-center text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{r.note}</p>
      </div>

      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/flashcards', icon: 'layers', label: t.flashcards.title },
            { to: '/practice', icon: 'pencil', label: t.practice.title },
            { to: '/mistakes', icon: 'flag', label: t.mistakes.title },
        ]}
      />
    </Shell>
  );
}
