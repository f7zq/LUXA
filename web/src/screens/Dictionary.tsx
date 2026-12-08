import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { Toast } from '../ui/Toast';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { NextSteps } from '../ui/ScreenLinks';
import { imgFailed } from '../ui/img';
import { canSpeak, useSpeaker } from '../lib/speech';
import { count, num } from '../lib/numbers';

/* 76 · 77 — /dictionary. كلمة الأسبوع بصورتها وصوتها، ومثال عليها، وقائمة نتائج بتتفلتر
   وأنت بتكتب، وكارت الأكثر بحثًا على الديسكتوب. الكلمات والنطق والجمل بيانات في الملف، مش في القاموس. */


type Word = {
  id: string;
  word: string;
  phonetic: string;
  level: string;
  ar: string;
  en: string;
  sentence: string;
};

const WORDS: Word[] = [
  {
    id: 'w1',
    word: 'gather',
    phonetic: '/ˈɡæðə/',
    level: 'A2',
    ar: 'يجمع · يلمّ',
    en: 'to bring things together',
    sentence: 'They gathered the papers from the desk.',
  },
  {
    id: 'w2',
    word: 'gathering',
    phonetic: '/ˈɡæðərɪŋ/',
    level: 'B1',
    ar: 'تجمع · لقاء',
    en: 'a meeting or a group of people',
    sentence: 'The gathering started after sunset.',
  },
  {
    id: 'w3',
    word: 'gather up',
    phonetic: '/ˌɡæðər ˈʌp/',
    level: 'B1',
    ar: 'يجمع الأشياء المتناثرة',
    en: 'to pick scattered things up',
    sentence: 'Gather up the cards before you leave.',
  },
];

const SAMPLE_QUERY = 'gather';

/* مسافة الحروف بين كلمتين: البحث بيستخدمها يقترح أقرب كلمة لما الكتابة فيها خطأ. */
const lev = (x: string, y: string): number => {
  const row = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i += 1) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= y.length; j += 1) {
      const keep = prev + (x[i - 1] === y[j - 1] ? 0 : 1);
      prev = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, keep);
    }
  }
  return row[y.length];
};

const WEEK = {
  word: 'harvest',
  phonetic: '/ˈhɑːvɪst/',
  ar: 'الحصاد · موسم جمع المحصول.',
  en: 'Harvest · the grain-collecting season.',
  sentence: 'The harvest begins in September.',
  sentenceAr: 'يبدأ الحصاد في سبتمبر.',
  img: '/images/word.jpg',
};

const TOP = [
  { id: 't1', word: 'achieve', ar: 'يُحقّق', en: 'to reach a goal', count: 84, img: '/images/story-5.jpg' },
  { id: 't2', word: 'seldom', ar: 'نادرًا', en: 'not often', count: 61, img: '/images/story-2.jpg' },
  { id: 't3', word: 'gathering', ar: 'تجمع · لقاء', en: 'a meeting', count: 47, img: '/images/story-3.jpg' },
];

export function Dictionary() {
  const { t, lang } = useI18n();
  const d = t.dictionary;
  const { s, toggleSavedWord } = useStore();
  const [q, setQ] = useState('');
  const [toast, setToast] = useState('');
  /* اختبار الكلمة من البطاقة نفسها: تلات معاني، واحد فيهم معناها، والغلط بيتقال له الصح. */
  const [quiz, setQuiz] = useState<{ word: string; pick: string | null } | null>(null);
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };

  const query = q.trim().toLowerCase();
  const shown = query.length >= 2 ? WORDS.filter((w) => w.word.toLowerCase().includes(query)) : WORDS;
  /* إن لم يجد البحث شيئًا، يقترح أقرب كلمة في القاموس بدل أن يقف على «لا توجد نتائج» فقط. */
  const nearest =
    shown.length === 0 && query.length >= 2
      ? WORDS.map((w) => ({ w, d: lev(query, w.word.toLowerCase()) })).sort((x, y) => x.d - y.d)[0]
      : null;
  const suggestion = nearest && nearest.d <= 2 ? nearest.w : null;

  /* Asked once per render: whether this browser can read a word aloud at all. */
  const speechOk = canSpeak();
  const speaker = useSpeaker(say, t.failure.speakNone);
  const playButton = (text: string, tone: 'plain' | 'solid') => (
    <button
      type="button"
      data-speak={speaker.active === text ? 'on' : 'off'}
      aria-pressed={speaker.active === text}
      onClick={() => speaker.toggle(text, text)}
      /* A browser without speech keeps a live button: the tap answers with the reason on screen, because a
         disabled button says nothing on a touch screen. */
      aria-label={(speechOk ? (speaker.active === text ? t.failure.speakStop : d.listen) : d.noAudio) + ': ' + text}
      className={
        'grid flex-none place-items-center rounded-full ' +
        (tone === 'solid'
          ? 'h-9 w-9 border border-gold/60 bg-bg/70 text-goldBright'
          : 'h-8 w-8 border border-line bg-surface2 text-ink2') +
        (speechOk ? '' : ' cursor-not-allowed opacity-45')
      }
    >
      <Icon name={speaker.active === text ? 'stop' : 'play'} size={13} />
    </button>
  );

  return (
    <Shell path="/dictionary" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">{d.subtitle}</p>

        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={SAMPLE_QUERY}
                aria-label={d.search}
                className="h-11 min-w-0 flex-1 rounded-[10px] border border-line bg-surface px-3 text-[calc(11.5px*var(--ui-scale,1))] text-ink placeholder:text-ink3 focus:border-gold focus:outline-none"
              />
              <button
                type="button"
                onClick={() => (q.trim().length >= 2 ? say(count(shown.length, lang, d.resultForms)) : say(d.needTwo))}
                className="h-11 flex-none rounded-[10px] bg-goldgrad px-4 text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk"
              >
                {d.search}
              </button>
            </div>

            <section className="relative h-[168px] overflow-hidden rounded-[12px] border border-line">
              <img loading="lazy" decoding="async" onError={imgFailed} src={WEEK.img} alt="" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-bg/90 via-bg/30 to-bg/40" />
              <span className="absolute top-2.5 end-2.5 rounded-full border border-lineWarm bg-bg/70 px-2.5 py-1 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright">
                {d.weekWord}
              </span>
              <span className="absolute top-2.5 start-2.5">{playButton(WEEK.word, 'solid')}</span>
              <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-0.5">
                <b className="font-en text-[calc(30px*var(--ui-scale,1))] font-bold leading-none text-ink" dir="ltr">
                  {WEEK.word}
                </b>
                <span className="font-en text-[calc(10px*var(--ui-scale,1))] text-ink2" dir="ltr">
                  {WEEK.phonetic}
                </span>
              </div>
            </section>

            <span className="text-end text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{lang === 'ar' ? WEEK.ar : WEEK.en}</span>

            <div className="flex items-center gap-2.5 rounded-[12px] border border-line bg-surface p-2.5">
              <img loading="lazy" decoding="async" onError={imgFailed} src={WEEK.img} alt="" className="h-12 w-16 flex-none rounded-[8px] object-cover" />
              <div className="min-w-0 flex-1">
                <p className="m-0 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink" dir="ltr">
                  {WEEK.sentence}
                </p>
                {lang === 'ar' && <p className="m-0 mt-0.5 text-[calc(10px*var(--ui-scale,1))] text-ink3">{WEEK.sentenceAr}</p>}
              </div>
              {playButton(WEEK.sentence, 'plain')}
            </div>

            <section className="hidden rounded-[12px] border border-line bg-surface px-3.5 py-3 lg:block">
              <div className="flex items-center justify-between gap-3">
                <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{d.top}</h2>
                <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{count(TOP.length, lang, d.wordForms)}</span>
              </div>
              <ul className="m-0 mt-1 flex list-none flex-col p-0">
                {TOP.map((w) => (
                  <li key={w.id} className="flex items-center gap-2.5 border-t border-line py-2">
                    <img loading="lazy" decoding="async" onError={imgFailed} src={w.img} alt="" className="h-9 w-11 flex-none rounded-[6px] object-cover" />
                    <div className="min-w-0 flex-1">
                      <b className="block font-en text-[calc(11px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                        {w.word}
                      </b>
                      <span className="block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{lang === 'ar' ? w.ar : w.en}</span>
                    </div>
                    <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3" dir="ltr">
                      {num(w.count, lang)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 lg:hidden">
              <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{d.results}</h2>
              <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{count(shown.length, lang, d.resultForms)}</span>
            </div>

            {shown.length === 0 ? (
              <div className="rounded-[12px] border border-line bg-surface px-3.5 py-6 text-center">
                <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.empty}</p>
                {suggestion ? (
                  <button
                    type="button"
                    data-suggest={suggestion.word}
                    onClick={() => setQ(suggestion.word)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-gold/55 bg-gold/10 px-3 py-1.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                  >
                    {d.suggest.split('{word}')[0]}
                    <b className="font-en" dir="ltr">
                      {suggestion.word}
                    </b>
                    {d.suggest.split('{word}')[1]}
                  </button>
                ) : null}
              </div>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {shown.map((w) => (
                  <li key={w.id} className="rounded-[12px] border border-line bg-surface">
                    <div className="flex items-center gap-2.5 p-2.5">
                      <span
                        aria-hidden
                        className="grid h-12 w-12 flex-none place-items-center rounded-[8px] border border-gold/30 bg-surface2 font-en text-[calc(15px*var(--ui-scale,1))] font-bold text-goldBright"
                        dir="ltr"
                      >
                        {w.word.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <b className="block font-en text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                          {w.word}
                        </b>
                        <span className="mt-0.5 block font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3" dir="ltr">
                          {w.phonetic}
                        </span>
                        <span className="mt-0.5 block text-[calc(10px*var(--ui-scale,1))] text-ink2">{lang === 'ar' ? w.ar : w.en}</span>
                      </div>
                      <button
                        type="button"
                        data-save={w.word}
                        aria-pressed={s.wordsSaved.some((x) => x.word === w.word)}
                        aria-label={(s.wordsSaved.some((x) => x.word === w.word) ? d.savedTo : d.saveTo) + ': ' + w.word}
                        title={s.wordsSaved.some((x) => x.word === w.word) ? d.savedTo : d.saveTo}
                        onClick={() => toggleSavedWord({ word: w.word, phonetic: w.phonetic, ar: w.ar, en: w.en })}
                        className={
                          'grid h-8 w-8 flex-none place-items-center rounded-full border ' +
                          (s.wordsSaved.some((x) => x.word === w.word)
                            ? 'border-gold/55 bg-gold/10 text-goldBright'
                            : 'border-line bg-surface2 text-ink2')
                        }
                      >
                        <Icon name="bookmark" size={13} />
                      </button>
                      <button
                        type="button"
                        data-quiz={w.word}
                        aria-label={d.quizCta + ': ' + w.word}
                        title={d.quizCta + ': ' + w.word}
                        onClick={() => setQuiz(quiz?.word === w.word ? null : { word: w.word, pick: null })}
                        className={
                          'grid h-8 w-8 flex-none place-items-center rounded-full border ' +
                          (quiz?.word === w.word ? 'border-gold/55 bg-gold/10 text-goldBright' : 'border-line bg-surface2 text-ink2')
                        }
                      >
                        <Icon name="poll" size={13} />
                      </button>
                      {playButton(w.word, 'plain')}
                      <span className="rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink3" dir="ltr">
                        {w.level}
                      </span>
                    </div>
                    {quiz?.word === w.word ? (
                      <div className="border-t border-line px-3 py-2">
                        <div className="flex flex-col gap-1" data-quiz-box={w.word}>
                            {quiz.pick ? null : (
                              <span className="block text-[calc(9px*var(--ui-scale,1))] text-ink3">{d.quizPick}</span>
                            )}
                            {(() => {
                              const correct = lang === 'ar' ? w.ar : w.en;
                              const others = shown.filter((x) => x.id !== w.id).slice(0, 2);
                              const opts = [correct, ...others.map((x) => (lang === 'ar' ? x.ar : x.en))];
                              const k = w.word.length % 3;
                              const order = [...opts.slice(k), ...opts.slice(0, k)];
                              return order.map((o) => {
                                const chosen = quiz.pick === o;
                                const right = o === correct;
                                return (
                                  <button
                                    key={o}
                                    type="button"
                                    data-quiz-option={o}
                                    onClick={() => setQuiz({ word: w.word, pick: o })}
                                    className={
                                      'rounded-[8px] border px-2 py-1 text-start text-[calc(9.5px*var(--ui-scale,1))] ' +
                                      (quiz.pick
                                        ? right
                                          ? 'border-gold/60 bg-gold/10 font-semibold text-goldBright'
                                          : chosen
                                            ? 'border-line bg-surface2 text-ink3 line-through'
                                            : 'border-line bg-surface2 text-ink3'
                                        : 'border-line bg-surface2 text-ink2')
                                    }
                                  >
                                    {o}
                                  </button>
                                );
                              });
                            })()}
                            {quiz.pick ? (
                              <span
                                data-quiz-result={quiz.pick === (lang === 'ar' ? w.ar : w.en) ? 'right' : 'wrong'}
                                className="block text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink2"
                              >
                                {(quiz.pick === (lang === 'ar' ? w.ar : w.en) ? d.quizRight : d.quizWrong).replace(
                                  '{meaning}',
                                  lang === 'ar' ? w.ar : w.en,
                                )}
                              </span>
                            ) : null}
                          </div>
                      </div>
                    ) : null}
                    <p className="m-0 border-t border-line px-3 py-2 text-center text-[calc(10.5px*var(--ui-scale,1))] text-ink2" dir="ltr">
                      {w.sentence}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/review', icon: 'book', label: t.review.title },
            { to: '/library', icon: 'layers', label: t.library.title },
            { to: '/learn', icon: 'grad', label: t.learn.title },
        ]}
      />
    </Shell>
  );
}
