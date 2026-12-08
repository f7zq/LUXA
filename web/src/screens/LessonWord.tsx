import { useState } from 'react';
import { useStored } from '../lib/useStored';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { MediaCard } from './trainParts';
import { nextExercise } from '../lib/nextExercise';
import { useI18n } from '../i18n';
import { num, ofCount, optMark } from '../lib/numbers';
import { useStore, REWARD } from '../store';
import { NextSteps } from '../ui/ScreenLinks';
import { imgFailed } from '../ui/img';
import { useSpeaker } from '../lib/speech';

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
    exampleAr: 'جمعت البطاقات من على الطاولة قبل الحصة.',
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
    exampleAr: 'نشرت البطاقات على الطاولة.',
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
    exampleAr: 'خلط البطاقات مرتين قبل أن يوزّعها.',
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
const LESSON_ID = 'lesson-new-word';

export function LessonWord() {
  const { t, lang } = useI18n();
  const l = t.lessonWord;
  const nav = useNavigate();
  /* موضع الكلمة والخطوة محفوظان على الجهاز: إغلاق الصفحة مايرجّعش القارئ لأول خطوة. */
  const [i, setI] = useStored('luxa-lw-i', 0);
  /* The six steps are real progress: the bar, the chips and the list all follow this number, and the last
     press is the one that records the lesson. */
  const [step, setStep] = useStored('luxa-lw-step', 0);
  const [picked, setPicked] = useState<string | null>(null);
  /* اللي أخطأ فيه في التدريب يعود مرة أخيرة قبل ما الجلسة تقفل. */
  const [missed, setMissed] = useState<string[]>([]);
  const [recheck, setRecheck] = useState(false);
  const [rePicked, setRePicked] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { learnWord, skipWord, addPoints, touch, completeLesson } = useStore();
  const w = WORDS[i % WORDS.length];
  const rec = { word: w.word, phonetic: w.phonetic, ar: w.ar, en: w.en };
  const ahead = AHEAD.filter((a) => a.word !== w.word);
  const unit = lang === 'ar' ? UNIT.ar : UNIT.en;
  /* نفس السمّاع المستخدم في بقية الشاشات: حالة تشغيل، وإيقاف بنفس الزر، ورسالة لو المتصفح بلا صوت. */
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 2200);
  };
  const speaker = useSpeaker(say, t.failure.speakNone);


  const skip = () => {
    skipWord(rec);
    touch();
    setI((v) => v + 1);
    setStep(0);
    setPicked(null);
    setFinished(false);
    setToast(l.skippedToast);
    window.setTimeout(() => setToast(null), 2000);
  };

  /* Each press moves one step of the six. The last press saves the word, pays the lesson once, records the
     lesson in the store, and shows the completion card instead of walking the reader to another screen. */
  const next = () => {
    if (finished) return;
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      setPicked(null);
      return;
    }
    /* خطأ واحد في التدريب معناه سؤال أخير قبل ما الدرس يقفل، فمافيش خطأ بيفضل مفتوح. */
    if (missed.length > 0 && !recheck) {
      setRecheck(true);
      setRePicked(null);
      return;
    }
    finish();
  };

  const finish = () => {
    learnWord(rec);
    addPoints(REWARD.lesson, 'lesson');
    completeLesson(LESSON_ID);
    touch();
    setFinished(true);
    setI(0);
    setStep(0);
    setMissed([]);
    setRecheck(false);
    setRePicked(null);
  };

  const goPractice = () => nav(nextExercise('word'), { state: { word: w.word } });

  /* Three meanings to choose between: the word's own and the other two words of the lesson. */
  const drill = [w.ar, ...WORDS.filter((x) => x.word !== w.word).map((x) => x.ar)];
  const reWord = WORDS.find((x) => x.word === missed[0]) ?? w;
  const reOptions = [reWord.ar, ...WORDS.filter((x) => x.word !== reWord.word).map((x) => x.ar)];
  const stepState = (k: number) => (finished || k < step ? 'done' : k === step ? 'now' : 'later');

  const aheadCard = (
    <section className="rounded-[12px] border border-line bg-surface p-0">
      <div className="flex items-baseline justify-between gap-2 border-b border-line px-3.5 py-2.5">
        <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{l.aheadTitle}</h2>
        <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
          {ahead.length} {l.aheadCountWord}
        </span>
      </div>
      {ahead.map((a, k) => (
        <div key={a.word} className={'flex items-center gap-2.5 px-3.5 py-2 ' + (k ? 'border-t border-line' : '')}>
          <span className="text-[calc(9px*var(--ui-scale,1))] text-ink3">{l.laterLabel}</span>
          <div className="min-w-0 flex-1 text-end">
            <b className="block text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">
              {a.word}
            </b>
            <span className="mt-0.5 block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{lang === 'ar' ? a.ar : a.en}</span>
          </div>
          <img loading="lazy" decoding="async" onError={imgFailed} src={a.img} alt="" className="h-8 w-8 flex-none rounded-[6px] object-cover" />
        </div>
      ))}
    </section>
  );

  return (
    <Shell
      path="/lesson/new-word"
      head={
        <>
          <h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">
            {unit}
          </h1>
          <span className="ms-auto flex-none text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">
            {l.wordLabel} {ofCount(i + 1, WORDS.length, lang, true)}
          </span>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex gap-1">
          {STEPS.map((s, k) => (
            <span key={s} className={'h-1 flex-1 rounded-full ' + (finished || k <= step ? 'bg-goldgrad' : 'bg-surface2')} />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5 lg:hidden">
          {STEPS.map((s) => (
            <span
              key={s}
              className={
                'rounded-full border px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' +
                (stepState(STEPS.indexOf(s)) === 'now'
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
            {step === 0 ? (
              <>
                <MediaCard
                  src={w.img}
                  word={w.word}
                  phonetic={w.phonetic}
                  level={w.level}
                  onPlay={() => speaker.toggle('word', w.word)}
                  playLabel={speaker.active === 'word' ? t.failure.speakStop : l.play}
                  playing={speaker.active === 'word'}
                />
                <p className="m-0 text-center leading-[1.9] text-ink2" style={{ fontSize: 'calc(11.5px * var(--read-scale, 1))' }}>{lang === 'ar' ? w.ar : w.en}</p>
              </>
            ) : null}

            {step === 1 ? (
              <section className="overflow-hidden rounded-[12px] border border-line bg-surface p-0">
                <img loading="lazy" decoding="async" onError={imgFailed} src={w.img} alt="" className="h-[150px] w-full object-cover" />
                <div className="flex flex-col gap-1.5 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3">{l.step_meaning}</span>
                    <b className="text-[calc(14px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">{w.word}</b>
                  </div>
                  <p className="m-0 text-center text-[calc(13px*var(--ui-scale,1))] leading-[1.9] text-ink">{lang === 'ar' ? w.ar : w.en}</p>
                </div>
              </section>
            ) : null}

            {step === 2 ? (
              <section className="overflow-hidden rounded-[12px] border border-line bg-surface p-0">
                <img loading="lazy" decoding="async" onError={imgFailed} src={w.exImg} alt="" className="h-[150px] w-full object-cover lg:h-[168px]" />
                <div className="flex flex-col gap-1.5 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => speaker.toggle('example', w.example)}
                      aria-label={speaker.active === 'example' ? t.failure.speakStop : l.playExample}
                      aria-pressed={speaker.active === 'example'}
                      data-speak={speaker.active === 'example' ? 'on' : 'off'}
                      className={
                        'grid h-8 w-8 place-items-center rounded-full border ' +
                        (speaker.active === 'example' ? 'border-gold/70 text-goldBright' : 'border-line text-ink3')
                      }
                    >
                      <Icon name={speaker.active === 'example' ? 'stop' : 'play'} size={11} />
                    </button>
                    <span className="text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">{l.exampleLabel}</span>
                  </div>
                  <p className="m-0 text-center text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink2" dir="ltr">{w.example}</p>
                  {lang === 'ar' ? (
                    <p className="m-0 text-center text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{w.exampleAr}</p>
                  ) : null}
                </div>
              </section>
            ) : null}

            {step === 3 ? (
              <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
                <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{l.drillAsk}</h2>
                <p className="m-0 mt-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink3">{l.drillSub}</p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {drill.map((o, i) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => {
                        setPicked(o);
                        if (o !== w.ar && !missed.includes(w.word)) setMissed((m) => [...m, w.word]);
                      }}
                      className={
                        'flex h-10 items-center gap-2 rounded-[10px] border px-3 text-start text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' +
                        (picked === null
                          ? 'border-line bg-surface2 text-ink2'
                          : o === w.ar
                            ? 'border-gold/60 bg-gold/10 text-goldBright'
                            : o === picked
                              ? 'border-danger/50 bg-surface2 text-danger'
                              : 'border-line bg-surface2 text-ink3')
                      }
                    >
                      <span className="grid h-5 w-5 flex-none place-items-center rounded-full border border-line text-[calc(9px*var(--ui-scale,1))] text-ink3">{optMark(i, lang)}</span>
                      <span className="min-w-0">{o}</span>
                    </button>
                  ))}
                </div>
                {picked !== null ? (
                  <p className="m-0 mt-2 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">
                    {picked === w.ar ? l.drillRight : l.drillWrong}
                  </p>
                ) : null}
              </section>
            ) : null}

            {step === 4 ? (
              <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
                <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{l.step_sound}</h2>
                <p className="m-0 mt-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink3">{l.soundHint}</p>
                <div className="mt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => speaker.toggle('word', w.word)}
                    aria-pressed={speaker.active === 'word'}
                    data-speak={speaker.active === 'word' ? 'on' : 'off'}
                    className="h-11 rounded-[11px] border border-gold/45 bg-surface2 text-[calc(12px*var(--ui-scale,1))] font-bold text-goldBright"
                  >
                    {speaker.active === 'word' ? t.failure.speakStop : l.play} · {w.phonetic}
                  </button>
                  <button
                    type="button"
                    onClick={() => speaker.toggle('example', w.example)}
                    aria-pressed={speaker.active === 'example'}
                    data-speak={speaker.active === 'example' ? 'on' : 'off'}
                    className="h-11 rounded-[11px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
                  >
                    {speaker.active === 'example' ? t.failure.speakStop : l.playExample}
                  </button>
                </div>
              </section>
            ) : null}

            {step === 5 ? (
              <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
                <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{l.step_review}</h2>
                <div className="mt-2 flex flex-col gap-1">
                  <b className="text-[calc(14px*var(--ui-scale,1))] font-bold text-ink" dir="ltr">{w.word}</b>
                  <span className="text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink2">{lang === 'ar' ? w.ar : w.en}</span>
                  <span className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3" dir="ltr">{w.example}</span>
                </div>
              </section>
            ) : null}

            <div className="lg:hidden">{aheadCard}</div>

            {finished ? (
              <section data-done className="rounded-[12px] border border-gold/40 bg-gold/[0.07] px-3.5 py-3">
                <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{l.doneTitle}</h2>
                <p className="m-0 mt-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink2">
                  {l.doneBody.replace('{n}', num(REWARD.lesson, lang))}
                </p>
                <div className="mt-2.5 flex flex-col gap-2 lg:flex-row lg:items-center">
                  <button
                    type="button"
                    data-next
                    onClick={goPractice}
                    className="h-11 flex-1 rounded-[11px] bg-goldgrad text-[calc(12px*var(--ui-scale,1))] font-bold text-goldInk"
                  >
                    {l.doneCta}
                  </button>
                  <button
                    type="button"
                    data-skip
                    onClick={() => {
                      setI((v) => v + 1);
                      setStep(0);
                      setPicked(null);
                      setFinished(false);
                    }}
                    className="mx-auto text-[calc(10px*var(--ui-scale,1))] text-ink3 lg:mx-0 lg:flex-none"
                  >
                    {l.nextWord}
                  </button>
                </div>
              </section>
            ) : (
              <>
            {recheck && missed.length > 0 ? (
              <section className="rounded-[12px] border border-gold/40 bg-surface px-3.5 py-3">
                <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{l.recheckTitle}</h2>
                <p className="m-0 mt-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink3">{l.recheckSub}</p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {reOptions.map((o, i) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setRePicked(o)}
                      className={
                        'flex h-10 items-center gap-2 rounded-[10px] border px-3 text-start text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' +
                        (rePicked === null
                          ? 'border-line bg-surface2 text-ink2'
                          : o === reWord.ar
                            ? 'border-gold/60 bg-gold/10 text-goldBright'
                            : o === rePicked
                              ? 'border-danger/50 bg-surface2 text-danger'
                              : 'border-line bg-surface2 text-ink3')
                      }
                    >
                      <span className="grid h-5 w-5 flex-none place-items-center rounded-full border border-line text-[calc(9px*var(--ui-scale,1))] text-ink3">{optMark(i, lang)}</span>
                      <span className="min-w-0">{o}</span>
                    </button>
                  ))}
                </div>
                {rePicked !== null ? (
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="m-0 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">
                      {rePicked === reWord.ar ? l.drillRight : l.drillWrong}
                    </p>
                    <button
                      type="button"
                      onClick={finish}
                      className="h-9 rounded-[10px] bg-goldgrad px-3 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk"
                    >
                      {l.recheckDone}
                    </button>
                  </div>
                ) : null}
              </section>
            ) : null}

              <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
                <button
                  type="button"
                  data-next
                  onClick={next}
                  className="h-11 flex-1 rounded-[11px] bg-goldgrad text-[calc(12px*var(--ui-scale,1))] font-bold text-goldInk"
                >
                  {step === STEPS.length - 1 ? l.finish : l.next}
                </button>
                <button
                  type="button"
                  data-skip
                  onClick={skip}
                  className="mx-auto text-[calc(10px*var(--ui-scale,1))] text-ink3 lg:mx-0 lg:flex-none"
                >
                  {l.skip}
                </button>
              </div>
              </>
            )}
          </div>

          <div className="hidden flex-col gap-3 lg:flex">
            <section className="rounded-[12px] border border-line bg-surface p-0">
              <div className="flex items-baseline justify-between gap-2 border-b border-line px-3.5 py-2.5">
                <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{l.stepsTitle}</h2>
                <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{l.stepLabel} {ofCount(step + 1, STEPS.length, lang, true)}</span>
              </div>
              {STEPS.map((s, k) => (
                <div
                  key={s}
                  className={
                    'flex items-center gap-2.5 px-3.5 py-2 ' +
                    (k ? 'border-t border-line ' : '') +
                    (stepState(k) === 'now' ? 'bg-gold/[0.06]' : '')
                  }
                >
                  <span
                    className={
                      'grid h-6 w-6 flex-none place-items-center rounded-full border text-[calc(9px*var(--ui-scale,1))] font-bold ' +
                      (stepState(k) === 'now' ? 'border-gold/60 text-goldBright' : 'border-line text-ink3')
                    }
                  >
                    {k + 1}
                  </span>
                  <span className="min-w-0 flex-1 text-end text-[calc(11px*var(--ui-scale,1))] text-ink2">{l[('step_' + s) as LK]}</span>
                  <span
                    className={
                      'flex-none rounded-full border px-1.5 py-0.5 text-[calc(8.5px*var(--ui-scale,1))] font-semibold ' +
                      (stepState(k) === 'now'
                        ? 'border-gold/50 bg-gold/10 text-goldBright'
                        : 'border-line text-ink3')
                    }
                  >
                    {l[('status_' + stepState(k)) as LK]}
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
