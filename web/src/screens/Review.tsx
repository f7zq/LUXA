import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { TrainHead, MediaCard, RowsCard, TrainActions } from './trainParts';

/* 56 · 57 — /review. مراجعة اليوم: الكلمة، سبب ظهورها النهاردة، وزرارين بيحرّكوا الطابور.
   الكلمات والأرقام بيانات في الملف، مش في القاموس. */

const CARDS = [
  { word: 'harvest', phonetic: '/ˈhɑː.vɪst/', ar: 'يحصد · يجمع المحصول من الأرض', en: 'to gather a crop from the ground' },
  { word: 'bargain', phonetic: '/ˈbɑː.ɡɪn/', ar: 'صفقة رخيصة · حاجة بسعر أقل من قيمتها', en: 'something bought for less than it is worth' },
  { word: 'fluent', phonetic: '/ˈfluː.ənt/', ar: 'بيتكلم بطلاقة', en: 'able to speak easily and smoothly' },
];

export function Review() {
  const { t, lang } = useI18n();
  const r = t.review;
  const [i, setI] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const card = CARDS[i % CARDS.length];

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 2000);
  };

  const next = (msg: string) => {
    say(msg);
    setI((v) => (v + 1) % 12);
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
    <Shell path="/review">
      <div className="flex flex-col gap-3">
        <TrainHead title={r.title} kicker={r.kicker} index={i + 3} total={12} />

        <MediaCard src="/images/word.jpg" word={card.word} phonetic={card.phonetic} onPlay={speak} playLabel={r.title} />
        <p className="m-0 text-center text-[11.5px] leading-[1.9] text-ink2">{lang === 'ar' ? card.ar : card.en}</p>

        <RowsCard title={r.question} kicker={lang === 'ar' ? 'من 12 كلمة' : 'of 12 words'} rows={r.rows} />

        <TrainActions
          left={{ label: r.forgot, onClick: () => next(r.forgotToast) }}
          right={{ label: r.keep, onClick: () => next(r.keepToast) }}
        />
        <p className="m-0 text-center text-[10px] leading-[1.8] text-ink3">{r.note}</p>
      </div>

      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
