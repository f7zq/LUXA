import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { useI18n } from '../i18n';
import { copyText } from '../lib/copy';
import { useStore } from '../store';
import { NextSteps } from '../ui/ScreenLinks';
import { imgFailed } from '../ui/img';
import { useSpeaker } from '../lib/speech';

/* 80 · 81 — /library/story. صفحة القراءة: الغلاف بصوته، نص القصة، كلمات القصة بمعانيها،
   وجملة نموذجية تتقرأ. «شارك» بينسخ الرابط، و«احفظ PDF» بيفتح نافذة الطباعة للحفظ كـ PDF.
   نص القصة والكلمات بيانات في الملف، مش في القاموس. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

const STORY_ID = 'a1';

const STORY = {
  titleAr: 'الرحلة إلى أسوان',
  titleEn: 'The Trip to Aswan',
  level: 'A2',
  minutes: 6,
  img: '/images/story-1.jpg',
  bodyAr: [
    'كان القطار يتحرك ببطء خارج المحطة، والضوء الأصفر يتسلل من النوافذ على المقاعد الخشبية. جلست سلمى بجوار أمها، تمسك بكيس صغير فيه ساندوتشات وبرتقالة، وتنظر إلى الأعمدة التي تمر بسرعة وتختفي.',
    'في أسوان كان الهواء مختلفًا. قالت أمها: «هنا تبدأ الرحلة الحقيقية». لم تفهم سلمى ما تعنيه بالضبط، لكنها ابتسمت، ونزلت من القطار وهي تحمل الكيس بيدها الأخرى.',
  ],
  bodyEn: [
    'The train moved slowly out of the station, the yellow light slipping through the windows onto the wooden seats. Salma sat next to her mother, holding a small bag with sandwiches and an orange, watching the poles rush past and disappear.',
    'The air in Aswan was different. Her mother said, "This is where the real journey begins." Salma did not quite understand, but she smiled, and stepped off the train holding the bag in her other hand.',
  ],
  closing: 'The train moved slowly out of the station, and the yellow light slipped through the windows onto the wooden seats.',
};

type Word = { id: string; word: string; phonetic: string; meaningAr: string; meaningEn: string; level: string; sentence: string };

const WORDS: Word[] = [
  {
    id: 's1',
    word: 'station',
    phonetic: '/ˈsteɪʃən/',
    meaningAr: 'محطة',
    meaningEn: 'a place where trains stop',
    level: 'A2',
    sentence: 'The train moved slowly out of the station.',
  },
  {
    id: 's2',
    word: 'wooden',
    phonetic: '/ˈwʊdən/',
    meaningAr: 'خشبي',
    meaningEn: 'made of wood',
    level: 'A2',
    sentence: 'The seats were wooden and cold.',
  },
  {
    id: 's3',
    word: 'slowly',
    phonetic: '/ˈsləʊli/',
    meaningAr: 'ببطء',
    meaningEn: 'at a low speed',
    level: 'A1',
    sentence: 'She read the letter slowly.',
  },
];

export function LibraryStory() {
  const { t, lang } = useI18n();
  const nav = useNavigate();
  const S = t.story;
  const [toast, setToast] = useState('');
  /* الجملة اللي بتتقرأ دلوقتي بتتظلل، فيتابع القارئ بعينه اللي سمعه. */
  const [said, setSaid] = useState<number | null>(null);
  const { s, markReading, toggleSavedWord } = useStore();
  /* الموضع يُحفظ مع القراءة نفسها ويُستأنف عند الفتح، بلا زر حفظ. */
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    const pct = s.reading[STORY_ID]?.pct ?? 0;
    if (pct <= 0) return;
    restored.current = true;
    /* الطول بيبان بعد ما الصور والخطوط تستقر، فبنعيد الضبط لحد ما الطول يثبت أو المستخدم يلمس الصفحة. */
    let touched = false;
    const mark = () => {
      touched = true;
    };
    window.addEventListener('wheel', mark, { passive: true });
    window.addEventListener('touchstart', mark, { passive: true });
    /* الهيدر ثابت وفوق النص، فالموضع بيتظبط على أول بلوك نص يبدأ تحت الهيدر مباشرة. */
    let snapped = false;
    const snap = () => {
      const head = document.querySelector('header');
      const gap = (head ? head.getBoundingClientRect().height : 0) + 8;
      const blocks = [...document.querySelectorAll('p, h2, h3, li')].filter(
        (el) => (el.textContent ?? '').trim().length > 0,
      );
      const hit = blocks.find((el) => el.getBoundingClientRect().top >= gap - 1);
      if (hit) window.scrollBy(0, hit.getBoundingClientRect().top - gap);
    };
    const apply = () => {
      if (touched) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      window.scrollTo(0, Math.round((pct / 100) * max));
      if (!snapped) {
        snapped = true;
        window.setTimeout(snap, 500);
      }
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(document.body);
    window.setTimeout(() => ro.disconnect(), 8000);
    window.addEventListener('load', apply);
  }, [s.reading]);
  useEffect(() => {
    let last = 0;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (max <= 0) return;
        const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / max) * 100)));
        if (pct >= 100 || pct - last >= 5) {
          last = pct;
          markReading(STORY_ID, pct);
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [markReading]);
  /* Opening the story is what puts it on the library's «كمل القراءة» card, and finishing it marks it read. */
  useEffect(() => {
    markReading(STORY_ID, 1);
  }, [markReading]);
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };


  const body = lang === 'ar' ? STORY.bodyAr : STORY.bodyEn;
  const title = lang === 'ar' ? STORY.titleAr : STORY.titleEn;
  const meaning = (w: Word) => (lang === 'ar' ? w.meaningAr : w.meaningEn);

  /* كلمات القصة بتتظلل جوه النص، وزرار واحد في آخر القراءة بيحوّلها بطاقات. */
  const wordList = WORDS.map((w) => w.word);
  const pattern = new RegExp('(' + wordList.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  const highlight = (text: string) =>
    text.split(pattern).map((part, i) =>
      wordList.some((w) => w.toLowerCase() === part.toLowerCase()) ? (
        <mark
          key={i}
          data-hl={part.toLowerCase()}
          className="rounded bg-gold/15 px-0.5 font-semibold text-goldBright"
        >
          {part}
        </mark>
      ) : (
        <span key={i}>{part}</span>
      ),
    );
  const sentences = body.map((par) => par.split(/(?<=[.!؟])\s+/).filter((x) => x.trim().length > 0));
  const flatSentences = sentences.flat();
  const speaker = useSpeaker(say, t.failure.speakNone);
  const speakStory = () => {
    setSaid(0);
    speaker.toggle(
      'story',
      flatSentences.join(' '),
      lang === 'ar' ? 'ar-EG' : 'en-GB',
      /* الحدود التي يعلنها المتصفح هي التي تحرّك التظليل، لا مؤقت مخمّن. */
      (charIndex) => {
        let acc = 0;
        for (let i = 0; i < flatSentences.length; i += 1) {
          acc += flatSentences[i].length + 1;
          if (charIndex < acc) {
            setSaid(i);
            return;
          }
        }
      },
      () => setSaid(null),
    );
  };

  const toCards = () => {
    const added = WORDS.filter((w) => !s.wordsSaved.some((x) => x.word === w.word));
    added.forEach((w) => toggleSavedWord({ word: w.word, phonetic: w.phonetic, ar: w.meaningAr, en: w.meaningEn }));
    say(added.length ? S.cardsToast : S.cardsNone);
  };

  const share = async () => {
    say((await copyText(window.location.href)) ? S.copied : t.failure.copyText);
  };

  const play = (text: string, tone: 'plain' | 'solid') => (
    <button
      type="button"
      onClick={() => speaker.toggle(text, text)}
      data-speak={speaker.active === text ? 'on' : 'off'}
      aria-pressed={speaker.active === text}
      aria-label={(speaker.active === text ? t.failure.speakStop : S.listen) + ': ' + text.slice(0, 40)}
      className={
        'grid flex-none place-items-center rounded-full ' +
        (tone === 'solid'
          ? 'h-11 w-11 border border-gold/60 bg-bg/60 text-goldBright backdrop-blur'
          : 'h-8 w-8 border border-line bg-surface2 text-ink2')
      }
    >
      <Icon name={speaker.active === text ? 'stop' : 'play'} size={tone === 'solid' ? 16 : 13} />
    </button>
  );

  return (
    <Shell path="/library/story" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{title}</h1>}>
      <div className="flex flex-col gap-3">


        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[1.9fr_1fr] lg:items-start lg:gap-5">
          {/* الغلاف + النص */}
          <div className="flex flex-col gap-3">
            <section className="relative h-[196px] overflow-hidden rounded-[12px] border border-line lg:h-[168px]">
              <img loading="lazy" decoding="async" onError={imgFailed} src={STORY.img} alt="" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-bg/80 via-bg/5 to-bg/5" />
              <span className="absolute top-3 start-3">
                <button
                  type="button"
                  data-story-play
                  onClick={speakStory}
                  data-speak={speaker.active === 'story' ? 'on' : 'off'}
                  aria-pressed={speaker.active === 'story'}
                  aria-label={speaker.active === 'story' ? t.failure.speakStop : S.listen}
                  className="grid h-11 w-11 flex-none place-items-center rounded-full border border-gold/60 bg-bg/60 text-goldBright backdrop-blur"
                >
                  <Icon name={speaker.active === 'story' ? 'stop' : 'play'} size={16} />
                </button>
              </span>
              <div className="absolute inset-x-0 bottom-2.5 flex flex-col items-start gap-0.5 px-3">
                <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink">
                  {fill(S.readTime, { l: STORY.level, n: STORY.minutes })}
                </span>
                <span className="font-en text-[calc(10px*var(--ui-scale,1))] text-ink2" dir="ltr">
                  {STORY.titleEn}
                </span>
              </div>
            </section>

            <section className="card flex flex-col gap-2.5 p-3.5">
              {body.map((p, pi) => (
                <p key={p.slice(0, 12)} className="m-0 leading-[2] text-ink2" style={{ fontSize: 'calc(11.5px * var(--read-scale, 1))' }}>
                  {sentences[pi]?.map((sent, k) => {
                    const base = sentences.slice(0, pi).reduce((n, arr) => n + arr.length, 0);
                    const idx = base + k;
                    return (
                      <span key={k} data-sent={idx} data-said={said === idx ? '1' : undefined} className={said === idx ? 'rounded bg-gold/15 text-goldBright' : undefined}>
                        {highlight(sent)}
                        {k < (sentences[pi]?.length ?? 0) - 1 ? ' ' : ''}
                      </span>
                    );
                  })}
                </p>
              ))}
            </section>

            <section className="card flex items-start gap-2.5 p-3.5">
              {play(STORY.closing, 'plain')}
              <div className="min-w-0 flex-1">
                <span className="block text-[calc(9px*var(--ui-scale,1))] font-semibold uppercase tracking-[0.16em] text-goldBright">
                  {S.readInEnglish}
                </span>
                <p className="m-0 mt-1 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink" dir="ltr">
                  {highlight(STORY.closing)}
                </p>
              </div>
            </section>

            <button
              type="button"
              data-finish
              onClick={() => {
                markReading(STORY_ID, 100);
                say(S.finishedToast);
                window.setTimeout(() => nav('/library'), 900);
              }}
              className="min-h-11 w-full rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
            >
              {S.finish}
            </button>

            <button
              type="button"
              data-story-cards
              onClick={toCards}
              className="min-h-11 w-full rounded-[10px] border border-lineWarm bg-surface text-[calc(11px*var(--ui-scale,1))] font-bold text-ink"
            >
              {S.cardsCta}
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={share}
                className="min-h-11 flex-1 rounded-[10px] border border-line bg-surface px-2.5 py-2 text-[calc(11px*var(--ui-scale,1))] font-bold leading-tight text-ink"
              >
                {S.share}
              </button>
              <button
                type="button"
                onClick={() => {
                  say(S.print);
                  window.setTimeout(() => window.print(), 400);
                }}
                className="min-h-11 flex-1 rounded-[10px] border border-lineWarm bg-surface px-2.5 py-2 text-[calc(11px*var(--ui-scale,1))] font-bold leading-tight text-ink"
              >
                {S.save}
              </button>
            </div>
          </div>

          {/* كلمات القصة */}
          <div className="flex flex-col gap-2.5 lg:pt-[180px]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{S.wordsTitle}</h2>
              <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{fill(S.wordsCount, { n: WORDS.length })}</span>
            </div>

            {WORDS.map((w) => (
              <section key={w.id} className="card flex flex-col p-3">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden
                    className="grid h-12 w-16 flex-none place-items-center rounded-[8px] border border-gold/30 bg-surface2 font-en text-[calc(15px*var(--ui-scale,1))] font-bold text-goldBright lg:h-10 lg:w-12"
                    dir="ltr"
                  >
                    {w.word.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block whitespace-nowrap font-en text-[calc(13px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
                      {w.word}
                    </b>
                    <span className="block font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3" dir="ltr">
                      {w.phonetic}
                    </span>
                    <span className="mt-0.5 block text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{meaning(w)}</span>
                  </div>
                  {play(w.word, 'plain')}
                  <span className="rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink3" dir="ltr">
                    {w.level}
                  </span>
                </div>
                <p className="m-0 mt-2 border-t border-line pt-2 text-[calc(10px*var(--ui-scale,1))] text-ink3" dir="ltr">
                  {w.sentence}
                </p>
              </section>
            ))}

          </div>
        </div>
      </div>
      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/library', icon: 'layers', label: t.library.title },
            { to: '/dictionary', icon: 'search', label: t.dictionary.title },
            { to: '/review', icon: 'book', label: t.review.title },
        ]}
      />
    </Shell>
  );
}
