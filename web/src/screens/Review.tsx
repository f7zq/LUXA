import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { TrainHead, MediaCard, RowsCard, TrainActions } from './trainParts';
import { REWARD, useStore } from '../store';
import { NextSteps } from '../ui/ScreenLinks';

/* 56 · 57 — /review. مراجعة اليوم: الكلمة، سبب ظهورها النهاردة، وزرارين بيحرّكوا الطابور.
   الكلمات والأرقام بيانات في الملف، مش في القاموس. */

const CARDS = [
  { word: 'harvest', phonetic: '/ˈhɑː.vɪst/', ar: 'يحصد · يجمع المحصول من الأرض', en: 'to gather a crop from the ground' },
  { word: 'bargain', phonetic: '/ˈbɑː.ɡɪn/', ar: 'صفقة رخيصة · شيء بسعر أقل من قيمته', en: 'something bought for less than it is worth' },
  { word: 'fluent', phonetic: '/ˈfluː.ənt/', ar: 'يتحدث بطلاقة', en: 'able to speak easily and smoothly' },
];

export function Review() {
  const { t, lang } = useI18n();
  const r = t.review;
  const [i, setI] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const { s, missWord, addPoints } = useStore();
  /* The reader's own words come first: what they skipped or finished in the lesson is what today's review
     is made of. The sample cards stay behind them so the queue is never empty. */
  const own = [...s.wordsSkipped, ...s.wordsLearned].map((w) => ({ word: w.word, phonetic: w.phonetic, ar: w.ar, en: w.en }));
  const cards = [...own.filter((w, k, all) => all.findIndex((x) => x.word === w.word) === k), ...CARDS];
  const card = cards[i % cards.length];

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 2000);
  };

  /* A review session is the whole queue. Answering the last card finishes it and records one review; when the
     plan's day is full the queue stops on that card and the bar says why. */
  const next = (msg: string) => {
    const last = i + 1 >= cards.length;
    if (last && !addPoints(REWARD.practice, 'practice')) return;
    say(msg);
    setI((v) => (v + 1) % cards.length);
  };

  const speak = () => {
    try {
      const u = new SpeechSynthesisUtterance(card.word);
      u.lang = 'en-GB';
      window.speechSynthesis.speak(u);
    } catch {
      /* no speech in this browser */
    }
  };

  return (
    <Shell path="/review" head={<h1 className="m-0 min-w-0 truncate text-title font-bold text-ink">{r.title}</h1>}>
      <div className="flex flex-col gap-3">
        <TrainHead kicker={r.kicker} index={i + 1} total={cards.length} />

        <MediaCard src="/images/word.jpg" word={card.word} phonetic={card.phonetic} onPlay={speak} playLabel={r.title} />
        <p className="m-0 text-center text-[11.5px] leading-[1.9] text-ink2">{lang === 'ar' ? card.ar : card.en}</p>

        <RowsCard title={r.question} kicker={`${cards.length}`} rows={r.rows} />

        <TrainActions
          left={{
            label: r.forgot,
            onClick: () => {
              missWord(card);
              next(r.forgotToast);
            },
          }}
          right={{ label: r.keep, onClick: () => next(r.keepToast) }}
        />
        <p className="m-0 text-center text-[10px] leading-[1.8] text-ink3">{r.note}</p>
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
