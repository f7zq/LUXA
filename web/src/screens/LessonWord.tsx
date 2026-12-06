import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { MediaCard } from './trainParts';
import { useI18n } from '../i18n';
import { useStore, REWARD } from '../store';
import { NextSteps } from '../ui/ScreenLinks';

/* 83 · 84 — /lesson/new-word. الكلمة الجديدة: خطوات الدرس، الكلمة بمعناها ومثالها،
   والكلمات اللي جاية في الدرس. الكلمات نفسها بيانات في الملف، مش في القاموس. */

const UNIT = { ar: 'أدوات الربط', en: 'Linking words' };

const WORDS = [
  {
    word: 'gather',
    phonetic: '/ˈɡæð.ər/',
    ar: 'يجمع · يلم الأشياء المتفرقة في مكان واحد.',
    en: 'to bring scattered things together in one place.',
    example: 'She gathered the cards from the table before the class.',
    exampleAr: 'جمعت البطاقات من على الطرابيزة قبل الحصة.',
    level: 'A2',
    img: '/images/word.jpg',
    exImg: '/images/story-1.jpg',
  },
  {
    word: 'spread',
    phonetic: '/spred/',
    ar: 'ينشر · يوزع الأشياء على سطح.',
    en: 'to open something out over a surface.',
    example: 'She spread the cards across the table.',
    exampleAr: 'نشرت البطاقات على الطرابيزة.',
    level: 'A2',
    img: '/images/story-2.jpg',
    exImg: '/images/story-4.jpg',
  },
  {
    word: 'shuffle',
    phonetic: '/ˈʃʌf.əl/',
    ar: 'يخلط · يغيّر ترتيب البطاقات.',
    en: 'to mix things into a different order.',
    example: 'He shuffled the deck twice before dealing.',
    exampleAr: 'خلط البطاقات مرتين قبل ما يوزع.',
    level: 'A2',
    img: '/images/story-3.jpg',
    exImg: '/images/story-5.jpg',
  },
];

const AHEAD = [
  { word: 'spread', ar: 'ينشر، يوزع على سطح', en: 'to spread over a surface', img: '/images/story-2.jpg' },
  { word: 'deck', ar: 'مجموعة البطاقات', en: 'a set of cards', img: '/images/story-3.jpg' },
  { word: 'shuffle', ar: 'يخلط البطاقات', en: 'to mix the cards', img: '/images/story-4.jpg' },
];

const STEPS = ['word', 'meaning', 'example', 'drill', 'sound', 'review'] as const;
type LK = keyof typeof import('../content/strings.en').en.lessonWord;
const STATUS: Record<(typeof STEPS)[number], 'done' | 'none' | 'now' | 'later'> = {
  word: 'done',
  meaning: 'none',
  example: 'now',
  drill: 'later',
  sound: 'later',
  review: 'later',
};

export function LessonWord() {
  const { t, lang } = useI18n();
  const l = t.lessonWord;
  const nav = useNavigate();
  const [i, setI] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const { learnWord, skipWord, addPoints, touch } = useStore();
  const w = WORDS[i % WORDS.length];
  const rec = { word: w.word, phonetic: w.phonetic, ar: w.ar, en: w.en };
  const ahead = AHEAD.filter((a) => a.word !== w.word);
  const unit = lang === 'ar' ? UNIT.ar : UNIT.en;

  const speak = (text: string) => {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-GB';
      window.speechSynthesis.speak(u);
    } catch {
      /* no speech in this browser */
    }
  };

  const skip = () => {
    skipWord(rec);
    touch();
    setI((v) => v + 1);
    setToast(l.skippedToast);
    window.setTimeout(() => setToast(null), 2000);
  };

  /* The next step carries the word with it, so the practice screen opens on the word just learned and the
     reader's points and streak move once, here. */
  const next = () => {
    learnWord(rec);
    addPoints(REWARD.word);
    touch();
    nav('/practice', { state: { word: w.word } });
  };

  const aheadCard = (
    <section className="rounded-[12px] border border-line bg-surface p-0">
      <div className="flex items-baseline justify-between gap-2 border-b border-line px-3.5 py-2.5">
        <h2 className="m-0 text-[12px] font-bold text-ink">{l.aheadTitle}</h2>
        <span className="text-[9.5px] text-ink3">
          {ahead.length} {l.aheadCountWord}
        </span>
      </div>
      {ahead.map((a, k) => (
        <div key={a.word} className={'flex items-center gap-2.5 px-3.5 py-2 ' + (k ? 'border-t border-line' : '')}>
          <span className="text-[9px] text-ink3">{l.laterLabel}</span>
          <div className="min-w-0 flex-1 text-end">
            <b className="block text-[11.5px] font-bold text-ink" dir="ltr">
              {a.word}
            </b>
            <span className="mt-0.5 block text-[9.5px] text-ink3">{lang === 'ar' ? a.ar : a.en}</span>
          </div>
          <img src={a.img} alt="" className="h-8 w-8 flex-none rounded-[6px] object-cover" />
        </div>
      ))}
    </section>
  );

  return (
    <Shell path="/lesson/new-word">
      <div className="flex flex-col gap-3">
        <header className="flex flex-col gap-1.5 pt-1">
          <div className="flex items-end justify-between gap-3">
            <h1 className="m-0 text-title font-bold text-ink">
              {l.title} · {unit}
            </h1>
            <span className="text-[11px] font-semibold text-ink2" dir="ltr">
              3 / 6
            </span>
          </div>
          <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-goldBright">
            {l.kicker} 3 OF 6
          </span>
          <div className="mt-0.5 flex gap-1">
            {STEPS.map((s, k) => (
              <span
                key={s}
                className={'h-1 flex-1 rounded-full ' + (k < 3 ? 'bg-goldgrad' : 'bg-surface2')}
              />
            ))}
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-center gap-1.5 lg:hidden">
          {STEPS.map((s) => (
            <span
              key={s}
              className={
                'rounded-full border px-2.5 py-1 text-[9.5px] font-semibold ' +
                (STATUS[s] === 'now'
                  ? 'border-gold/50 bg-gold/10 text-goldBright'
                  : 'border-line text-ink3')
              }
            >
              {l[('step_' + s) as LK]}
            </span>
          ))}
        </div>

        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[1fr_292px] lg:items-start">
          <div className="flex flex-col gap-3">
            <MediaCard
              src={w.img}
              word={w.word}
              phonetic={w.phonetic}
              level={w.level}
              onPlay={() => speak(w.word)}
              playLabel={l.play}
            />

            <p className="m-0 text-center text-[11.5px] leading-[1.9] text-ink2">{lang === 'ar' ? w.ar : w.en}</p>

            <section className="overflow-hidden rounded-[12px] border border-line bg-surface p-0">
              <img src={w.exImg} alt="" className="h-[150px] w-full object-cover lg:h-[168px]" />
              <div className="flex flex-col gap-1.5 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => speak(w.example)}
                    aria-label={l.playExample}
                    className="grid h-8 w-8 place-items-center rounded-full border border-line text-ink3"
                  >
                    <Icon name="play" size={11} />
                  </button>
                  <span className="text-[11px] font-bold text-ink">{l.exampleLabel}</span>
                </div>
                <p className="m-0 text-center text-[11px] leading-[1.8] text-ink2" dir="ltr">
                  {w.example}
                </p>
                {lang === 'ar' ? (
                  <p className="m-0 text-center text-[10px] leading-[1.8] text-ink3">{w.exampleAr}</p>
                ) : null}
              </div>
            </section>

            <div className="lg:hidden">{aheadCard}</div>

            <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
              <button
                type="button"
                data-next
                onClick={next}
                className="h-11 flex-1 rounded-[11px] bg-goldgrad text-[12px] font-bold text-goldInk"
              >
                {l.next}
              </button>
              <button
                type="button"
                data-skip
                onClick={skip}
                className="mx-auto text-[10px] text-ink3 lg:mx-0 lg:flex-none"
              >
                {l.skip}
              </button>
            </div>
          </div>

          <div className="hidden flex-col gap-3 lg:flex">
            <section className="rounded-[12px] border border-line bg-surface p-0">
              <div className="flex items-baseline justify-between gap-2 border-b border-line px-3.5 py-2.5">
                <h2 className="m-0 text-[12px] font-bold text-ink">{l.stepsTitle}</h2>
                <span className="text-[9.5px] text-ink3">{l.stepsCount}</span>
              </div>
              {STEPS.map((s, k) => (
                <div
                  key={s}
                  className={
                    'flex items-center gap-2.5 px-3.5 py-2 ' +
                    (k ? 'border-t border-line ' : '') +
                    (STATUS[s] === 'now' ? 'bg-gold/[0.06]' : '')
                  }
                >
                  <span
                    className={
                      'grid h-6 w-6 flex-none place-items-center rounded-full border text-[9px] font-bold ' +
                      (STATUS[s] === 'now' ? 'border-gold/60 text-goldBright' : 'border-line text-ink3')
                    }
                  >
                    {k + 1}
                  </span>
                  <span className="min-w-0 flex-1 text-end text-[11px] text-ink2">{l[('step_' + s) as LK]}</span>
                  <span
                    className={
                      'flex-none rounded-full border px-1.5 py-0.5 text-[8.5px] font-semibold ' +
                      (STATUS[s] === 'now'
                        ? 'border-gold/50 bg-gold/10 text-goldBright'
                        : 'border-line text-ink3')
                    }
                  >
                    {l[('status_' + STATUS[s]) as LK]}
                  </span>
                </div>
              ))}
            </section>
            {aheadCard}
          </div>
        </div>
      </div>

      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/review', icon: 'book', label: t.review.title },
            { to: '/dictionary', icon: 'search', label: t.dictionary.title },
            { to: '/practice', icon: 'pencil', label: t.practice.title },
        ]}
      />
    </Shell>
  );
}
