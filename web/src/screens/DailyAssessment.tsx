import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { Toast } from '../ui/Toast';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStored } from '../lib/useStored';
import { useStore } from '../store';
import { Link } from 'react-router-dom';
import { ofCount, pct, num, optMark } from '../lib/numbers';
import { canSpeak, useSpeaker } from '../lib/speech';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';

/* 72 · 73 — /daily-assessment. سؤال اليوم: صورة ومشغل، جملة ناقصة وأربع اختيارات،
   والاختيار بيسجل والزر بينقل للسؤال اللي بعده، والنقاط تحت بتتحرك مع التقدم.
   الجمل والاختيارات بيانات إنجليزية في الملف. */

const ITEMS = [
  { id: 'd1', sentence: 'I ____ my homework before dinner.', options: ['finish', 'finished', 'finishing', 'finishes'] },
  { id: 'd2', sentence: 'She ____ the bus every morning.', options: ['take', 'takes', 'taking', 'taken'] },
  { id: 'd3', sentence: 'We ____ to the market yesterday.', options: ['go', 'went', 'gone', 'going'] },
  { id: 'd4', sentence: 'They ____ dinner when I called.', options: ['have', 'were having', 'had had', 'having'] },
  { id: 'd5', sentence: 'He ____ the keys on the table.', options: ['put', 'puts', 'putting', 'putted'] },
];
const TOTAL = ITEMS.length;
const TRIES = { done: 2, max: 3 };
const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export function DailyAssessment() {
  const { t, lang } = useI18n();
  const d = t.daily;
  /* السؤال اللي وقف عنده محفوظ على الجهاز، فإغلاق الصفحة لا يرجّعه لأول سؤال. */
  const [idx, setIdx] = useStored<number>('luxa-da-i', 0);
  /* سجل يومي حقيقي: كل يوم بيتسجل فيه عدد اللي جاوبته وهل خلصت، فبطاقة الأمس بتقرا من واقع مش من رقم مكتوب. */
  const [log, setLog] = useStored<Record<string, { answered: number; done: boolean }>>('luxa-daily-log', {});
  const { touch } = useStore();
  const keyOf = (dt: Date) => `${dt.getFullYear()}-${dt.getMonth() + 1}-${dt.getDate()}`;
  const today = keyOf(new Date());
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterday = log[keyOf(y)];
  const logToday = (answered: number, done: boolean) =>
    setLog({ ...log, [today]: { answered: Math.max(answered, log[today]?.answered ?? 0), done: done || (log[today]?.done ?? false) } });
  const [picked, setPicked] = useState<number | null>(null);
  const [toast, setToast] = useState('');
  /* عدد مرات السماع مقيس من ضغطات الزر نفسه، والنتيجة بتسمّي المهارة اللي تراجعت، مش كلمة «تراجعت» سايبة. */
  const [listens, setListens] = useState(0);
  const [result, setResult] = useState<{ listens: number; answered: number } | null>(null);
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };
  const item = ITEMS[idx];

  /* نفس السمّاع المستخدم في بقية الشاشات، والعدّاد لا يزيد إلا لو الصوت اشتغل فعلًا. */
  const speaker = useSpeaker(say, t.failure.speakNone);
  const speak = () => {
    if (!speaker.active && canSpeak()) setListens((n) => n + 1);
    speaker.toggle('sentence', item.sentence.replace('____', 'blank'));
  };

  const next = () => {
    if (picked === null) {
      say(d.pickFirst);
      return;
    }
    if (idx + 1 >= TOTAL) {
      /* إنهاء التقييم بيسجّل اليوم في السلسلة، والسجل بيثبت إن اليوم خلص. */
      touch();
      logToday(TOTAL, true);
      setResult({ listens, answered: TOTAL });
      setPicked(null);
      setIdx(0);
      return;
    }
    logToday(idx + 1, false);
    setIdx((v) => v + 1);
    setPicked(null);
  };

  return (
    <Shell path="/daily-assessment" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}>
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[1fr_260px] lg:items-start lg:gap-5">
        <div className="flex flex-col gap-3">
          <header className="flex flex-col items-end gap-1 pt-1">
            <Eyebrow ar="" en={d.kicker} />
            <span className="mt-0.5 text-end text-[calc(10.5px*var(--ui-scale,1))] leading-[1.9] text-ink3">{d.subtitle}</span>
            <span className="text-end text-[calc(10px*var(--ui-scale,1))] leading-[1.85] text-ink3">{d.streakRule}</span>
          </header>

          {result ? null : (
          <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2">
              {d.question} {ofCount(result ? TOTAL : idx + 1, TOTAL, lang)}
            </span>
            <span className="rounded-full border border-line px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2">
              {d.passChip}
            </span>
          </div>

          <div className="flex h-1 w-full overflow-hidden rounded-full bg-surface2">
            <div className="h-full rounded-full bg-goldgrad" style={{ width: ((idx + 1) / TOTAL) * 100 + '%' }} />
          </div>
          </>
          )}

          {result ? null : (
          <>
          <section className="overflow-hidden rounded-[12px] border border-line bg-surface">
            <div className="flex items-center justify-between gap-2 px-3.5 pt-3">
              <button
                type="button"
                onClick={speak}
                aria-pressed={speaker.active === 'sentence'}
                data-speak={speaker.active === 'sentence' ? 'on' : 'off'}
                className={
                  'flex h-9 items-center gap-2 rounded-full border px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                  (speaker.active === 'sentence' ? 'border-gold bg-gold/15 text-goldBright' : 'border-gold/60 text-goldBright')
                }
              >
                <Icon name={speaker.active === 'sentence' ? 'stop' : 'play'} size={12} />
                {speaker.active === 'sentence' ? t.failure.speakStop : d.listen}
              </button>
              <span className="text-[calc(9px*var(--ui-scale,1))] text-ink3">{d.audioNote}</span>
            </div>
            <div className="px-3.5 py-3">
              <span className="block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{d.prompt}</span>
              <p className="m-0 mt-2 text-center text-[calc(12.5px*var(--ui-scale,1))] leading-[1.9] text-ink" dir="ltr">
                {item.sentence}
              </p>
            </div>
          </section>

          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {item.options.map((opt, i) => (
              <li key={opt}>
                <button
                  type="button"
                  onClick={() => setPicked(i)}
                  aria-pressed={picked === i}
                  className={
                    'flex h-11 w-full items-center justify-start gap-2.5 rounded-[10px] border px-3 text-start ' +
                    (picked === i ? 'border-gold bg-gold/10' : 'border-line bg-surface')
                  }
                >
                  <span
                    className={
                      'grid h-5 w-5 flex-none place-items-center rounded-full text-[calc(9.5px*var(--ui-scale,1))] font-bold ' +
                      (picked === i ? 'bg-goldgrad text-goldInk' : 'border border-line text-ink3')
                    }
                  >
                    {optMark(i, lang)}
                  </span>
                  <span className="text-[calc(12px*var(--ui-scale,1))] font-semibold text-ink" dir="ltr">
                    {opt}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={next}
            className="h-11 w-full rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk"
          >
            {d.next}
          </button>
          </>
          )}

          <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
            <b className="block text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.yesterdayTitle}</b>
            <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">
              {yesterday
                ? fill(d.yesterdayDone, { n: num(yesterday.answered, lang), total: num(TOTAL, lang) })
                : d.yesterdayNone}
            </p>
          </section>

          {result ? (
            <section className="rounded-[12px] border border-line bg-surface px-3.5 py-3">
              <b className="block text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.resultTitle}</b>
              <p className="m-0 mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.85] text-ink2">
                {result.listens === 0
                  ? fill(d.listeningZero, { total: num(result.answered, lang) })
                  : result.listens < Math.ceil(result.answered / 2)
                    ? fill(d.listeningDown, { n: num(result.listens, lang), total: num(result.answered, lang) })
                    : fill(d.listeningFine, { n: num(result.listens, lang) })}
              </p>
              {result.listens < Math.ceil(result.answered / 2) || result.listens === 0 ? (
                <Link
                  to="/practice"
                  data-listen-drill
                  className="mt-2 grid h-10 place-items-center rounded-[10px] bg-goldgrad text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk"
                >
                  {d.listenDrill}
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setListens(0);
                  setPicked(null);
                  setIdx(0);
                }}
                className="mt-2 w-full bg-transparent text-center text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2 underline"
              >
                {d.restart}
              </button>
            </section>
          ) : null}

          {result ? null : (
          <div className="flex items-center justify-center gap-1.5 pb-1">
            {ITEMS.map((it, i) => (
              <span
                key={it.id}
                className={'h-1.5 w-1.5 rounded-full ' + (i === idx ? 'bg-goldBright' : 'bg-surface2')}
              />
            ))}
          </div>
          )}
        </div>

        <section className="hidden rounded-[12px] border border-line bg-surface px-3.5 py-3 lg:block">
          <h2 className="m-0 text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{d.title}</h2>
          <ul className="m-0 mt-1 flex list-none flex-col p-0">
            <li className="flex items-center justify-between gap-3 py-2">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{d.question}</span>
              <b className="text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">
                {ofCount(idx + 1, TOTAL, lang)}
              </b>
            </li>
            <li className="flex items-center justify-between gap-3 py-2">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{d.toPass}</span>
              <b className="text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">
                {pct(80, lang)}
              </b>
            </li>
            <li className="flex items-center justify-between gap-3 py-2">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink2">{d.tries}</span>
              <b className="text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">
                {ofCount(TRIES.done, TRIES.max, lang, true)}
              </b>
            </li>
          </ul>
          <p className="m-0 mt-1 text-[calc(9.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.note}</p>
        </section>
      </div>
      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/learn', icon: 'book', label: t.learn.title },
            { to: '/review', icon: 'layers', label: t.review.title },
            { to: '/profile/achievements', icon: 'trophy', label: t.profile.tabs.achievements },
        ]}
      />
    </Shell>
  );
}
