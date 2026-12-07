import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { TrainHead, MediaCard, RowsCard, TrainActions } from './trainParts';
import { useStore } from '../store';
import { NextSteps } from '../ui/ScreenLinks';

/* 58 · 59 — /flashcards. البطاقة والكلمة، المعنى والمثال، وحالة المجموعة، وزرارين.
   الكلمات والأرقام بيانات في الملف، مش في القاموس. */

const CARDS = [
  { word: 'gather', phonetic: '/ˈɡæð.ər/', ar: 'يجمع · يلم الأشياء المتفرقة في مكان واحد', en: 'to bring scattered things together in one place', example: 'She gathered the cards from the table.' },
  { word: 'unless', phonetic: '/ənˈles/', ar: 'إلا إذا · بشرط عدم حدوث كذا', en: 'except if', example: 'We will walk unless it rains.' },
  { word: 'although', phonetic: '/ɔːlˈðəʊ/', ar: 'رغم أن', en: 'even though', example: 'Although it was late, she kept reading.' },
];

export function Flashcards() {
  const { t, lang } = useI18n();
  const f = t.flashcards;
  const [i, setI] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const { s } = useStore();
  /* Saved and learned words join the deck, so a word kept on the lesson or dictionary screen comes back here. */
  const own = [...s.wordsSaved, ...s.wordsLearned].map((w) => ({ word: w.word, phonetic: w.phonetic, ar: w.ar, en: w.en, example: '' }));
  const cards = [...own.filter((w, k, all) => all.findIndex((x) => x.word === w.word) === k), ...CARDS];
  const card = cards[i % cards.length];

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 2000);
  };

  const speak = (text: string) => {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-GB';
      window.speechSynthesis.speak(u);
    } catch {
      /* no speech in this browser */
    }
  };

  return (
    <Shell path="/flashcards" head={<h1 className="m-0 min-w-0 truncate text-title font-bold text-ink">{f.title}</h1>}>
      <div className="flex flex-col gap-3">
        <TrainHead kicker={f.kicker} index={i + 1} total={cards.length} />

        <MediaCard src="/images/word.jpg" word={card.word} phonetic={card.phonetic} onPlay={() => speak(card.word)} playLabel={f.title} />

        <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-[12px] font-bold text-ink">{f.meaningLabel}</h2>
            <button
              type="button"
              onClick={() => speak(card.example)}
              aria-label={f.meaningLabel}
              className="grid h-7 w-7 place-items-center rounded-full border border-line text-ink3"
            >
              <Icon name="play" size={11} />
            </button>
          </div>
          <p className="m-0 mt-1 text-[11.5px] leading-[1.9] text-ink2">{lang === 'ar' ? card.ar : card.en}</p>
          {card.example ? (
            <p className="m-0 mt-1.5 text-[10.5px] leading-[1.8] text-ink3" dir="ltr">
              {card.example}
            </p>
          ) : null}
        </section>

        <RowsCard title={f.collection} kicker={lang === 'ar' ? 'أدوات الربط · 20 بطاقة' : 'Linking words · 20 cards'} rows={f.rows} />

        <TrainActions
          left={{ label: f.unsure, onClick: () => { say(f.unsureToast); setI((v) => v + 1); } }}
          right={{ label: f.know, onClick: () => { say(f.knowToast); setI((v) => v + 1); } }}
        />
        <p className="m-0 text-center text-[10px] leading-[1.8] text-ink3">{f.note}</p>
      </div>

      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/review', icon: 'book', label: t.review.title },
            { to: '/speed', icon: 'flame', label: t.speed.title },
            { to: '/practice', icon: 'pencil', label: t.practice.title },
        ]}
      />
    </Shell>
  );
}
