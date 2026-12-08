import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import type { IconName } from '../ui/icons';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';
import { useStore } from '../store';
import { imgFailed } from '../ui/img';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';
import { DAY_STEPS, PLAN_DAYS, dueWords, planDay, stepsToday } from '../lib/progress';
import { count, num } from '../lib/numbers';
import { useSpeaker } from '../lib/speech';
import { zero } from '../lib/zero';

/* 06 · 19 — تعلّم. المسار والستريك ودرس اليوم وكلمة اليوم والمهارات والمراجعة والدروس القادمة، بأرقام الموكاب.
   كل زرار بيعمل حاجة: الدرس والمراجعة والدروس القادمة بيفتحوا خطوات الدرس، والحفظ والنطق والأمثلة شغالين. */

function StepsSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const l = t.learn;
  return (
    <section className="card border-gold/45 p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 text-sm2 font-bold text-ink">{l.lesson.sheetTitle}</h2>
        <button type="button" onClick={onClose} className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
          {l.lesson.close}
        </button>
      </div>
      <ol className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
        {l.steps.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2 text-[calc(11.5px*var(--ui-scale,1))]">
            <span
              className={
                'grid h-5 w-5 flex-none place-items-center rounded-full border text-[calc(9px*var(--ui-scale,1))] ' +
                (s.done ? 'border-transparent bg-goldgrad text-goldInk' : 'border-line text-ink3')
              }
            >
              {s.done ? <Icon name="check" size={10} /> : i + 1}
            </span>
            <span className={s.done ? 'text-ink2' : 'text-ink'}>{s.label}</span>
          </li>
        ))}
      </ol>
      <p className="m-0 mt-2 flex items-start gap-2 border-t border-line pt-2 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">
        <span className="flex-none rounded-full border border-dashed border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold">
          {l.lesson.start}
        </span>
        {l.lesson.sheetNote}
      </p>
    </section>
  );
}

function WordCard({ say }: { say: (s: string) => void }) {
  const { t } = useI18n();
  const w = t.learn.word;
  const { s, toggleSavedWord } = useStore();
  const saved = s.wordsSaved.some((x) => x.word === w.word);
  const [more, setMore] = useState(false);

  const speaker = useSpeaker(say, t.failure.speakNone);
  const speak = () => speaker.toggle('word', w.word);

  if (!w.word) {
    return (
      <section className="overflow-hidden rounded-lg border border-gold/40 bg-surface">
        <div className="relative flex min-h-[172px] flex-col items-center justify-center gap-2.5 bg-wordart px-4 pb-[18px] pt-3.5">
          <span className="word-media absolute inset-0">
            <img loading="lazy" decoding="async" onError={imgFailed} src="/images/word.jpg" alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-0 bg-storyTop" />
          </span>
          <span className="absolute start-3.5 top-3 z-[2] text-[calc(11px*var(--ui-scale,1))] text-goldBright">{w.kickerAr}</span>
          <p className="relative z-[2] m-0 text-center text-base2 text-ink">{t.home.word.empty}</p>
        </div>
        <div className="flex items-center justify-between gap-2.5 border-t border-line bg-wordFoot px-4 py-[11px]">
          <span className="text-meta text-ink3">{t.home.word.emptyNote}</span>
        </div>
      </section>
    );
  }

  return (
    <section className="card flex flex-col gap-1.5 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <Eyebrow ar={w.kickerAr} en={w.kicker} />
        <button
          type="button"
          onClick={speak}
          data-speak={speaker.active === 'word' ? 'on' : 'off'}
          aria-pressed={speaker.active === 'word'}
          aria-label={(speaker.active === 'word' ? t.failure.speakStop : w.listen) + ': ' + w.word}
          className="grid h-8 w-8 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2"
        >
          <Icon name={speaker.active === 'word' ? 'stop' : 'play'} size={14} />
        </button>
      </div>
      <div className="flex flex-col items-start">
        <b className="text-[calc(22px*var(--ui-scale,1))] font-bold leading-tight text-ink" dir="ltr">
          {w.word}
        </b>
        <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3" dir="ltr">
          {w.phonetic}
        </span>
      </div>
      <p className="m-0 mt-1 text-start text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{w.meaning}</p>
      <p className="m-0 text-start text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink3">{w.quote}</p>
      {more ? (
        <ul className="m-0 flex list-none flex-col gap-1 border-t border-line pt-1.5 text-start text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink2">
          {w.examples.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={saved}
          onClick={() => toggleSavedWord({ word: w.word, phonetic: w.phonetic, ar: w.meaning, en: w.meaning })}
          className={
            'h-9 rounded-[9px] px-3 text-[calc(11.5px*var(--ui-scale,1))] font-bold ' +
            (saved ? 'border border-gold/45 bg-surface2 text-goldBright' : 'bg-goldgrad text-goldInk shadow-goldBtn')
          }
        >
          {saved ? w.saved : w.save}
        </button>
        <button
          type="button"
          onClick={speak}
          data-speak={speaker.active === 'word' ? 'on' : 'off'}
          aria-pressed={speaker.active === 'word'}
          className={'min-h-[44px] rounded-[9px] border px-3 text-[calc(11.5px*var(--ui-scale,1))] font-semibold ' + (speaker.active === 'word' ? 'border-gold bg-gold/15 text-goldBright' : 'border-line bg-surface2 text-ink')}
        >
          {speaker.active === 'word' ? t.failure.speakStop : w.listen}
        </button>
        <button
          type="button"
          aria-expanded={more}
          onClick={() => setMore((v) => !v)}
          className="h-9 rounded-[9px] border border-line bg-surface2 px-3 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink"
        >
          {more ? w.less : w.more}
        </button>
      </div>
    </section>
  );
}

function Skills() {
  const { t, lang } = useI18n();
  const p = t.learn.progress;
  const { s } = useStore();
  /* The bar is the reader's own curriculum: lessons finished out of the plan's lessons. The per-skill shares that
     used to sit here were numbers written in the dictionary, and a fixed percentage next to a real count is the
     one thing a screen like this cannot afford. */
  const done = s.lessonsDone.length;
  const total = 12;
  const pct = Math.min(100, Math.round((done / total) * 100));
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 text-sm2 font-bold text-ink">{p.title}</h2>
        <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{done === 0 ? zero(lang).noLessons : p.fmt.replace('{a}', num(done, lang)).replace('{b}', num(total, lang))}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface3">
        <span className="block h-full rounded-full bg-goldgrad" style={{ width: pct + '%' }} />
      </div>
    </section>
  );
}

function Review({ onOpen }: { onOpen: () => void }) {
  const { t, lang } = useI18n();
  const r = t.learn.review;
  const { s } = useStore();
  /* The count is the reader's own queue, the same number /review opens on. */
  const due = dueWords(s);
  return (
    <section className="card flex items-center justify-between gap-2.5 p-3">
      <div className="min-w-0">
        <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{r.title}</b>
        <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{due > 0 ? r.dueFmt.replace('{n}', count(due, lang, r.dueForms)) : r.dueNone}</span>
      </div>
      <button
        type="button"
        onClick={onOpen}
        disabled={due === 0}
        className={
          'min-h-[44px] flex-none rounded-[9px] px-3.5 text-[calc(11.5px*var(--ui-scale,1))] font-bold ' +
          (due === 0 ? 'cursor-not-allowed border border-line bg-surface2 text-ink3' : 'bg-goldgrad text-goldInk shadow-goldBtn')
        }
      >
        {r.cta}
      </button>
    </section>
  );
}

function Upcoming({ onOpen }: { onOpen: () => void }) {
  const { t } = useI18n();
  const u = t.learn.upcoming;
  return (
    <section className="card flex flex-col p-0 px-3">
      <h2 className="m-0 py-2.5 text-sm2 font-bold text-ink">{u.title}</h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {u.rows.map((r) => (
          <li key={r.id} className="border-t border-line">
            <button type="button" onClick={onOpen} className="flex w-full items-center gap-2.5 py-2.5 text-start">
              <span className="grid h-8 w-8 flex-none place-items-center rounded-[9px] border border-line bg-surface2 text-ink2">
                <Icon name={r.icon as IconName} size={14} />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{r.title}</b>
                <span className="block text-[calc(10px*var(--ui-scale,1))] text-ink3">{r.meta}</span>
              </span>
              <Icon name="chevron" size={13} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Learn() {
  const { t, lang } = useI18n();
  const l = t.learn;
  const nav = useNavigate();
  const { s } = useStore();
  /* The streak and the numbers that come from it are the reader's own; the goal and the review count need a
     schedule that only a server has, so they keep the approved sample value. */
  const cat = new Intl.PluralRules(lang).select(s.streak);
  const units = l.streak.units as Record<string, string>;
  const streakText =
    s.streak === 0
      ? zero(lang).notStarted
      : cat === 'one' || cat === 'two'
        ? (units[cat] ?? units.other)
        : `${new Intl.NumberFormat(lang).format(s.streak)} ${units[cat] ?? units.other}`;
  /* الأسبوع يبدأ السبت: العمود الأول هو السبت، ثم يمشي في اتجاه القراءة. getDay() يعطي الأحد صفرًا. */
  const todayIdx = [1, 2, 3, 4, 5, 6, 0][new Date().getDay()];
  /* آخر سبعة أيام تنتهي بالنهارده، مش أسبوع تقويمي: السلسلة الطويلة كانت بتتقسم على حدّ الأسبوع فتظهر فجوة. */
  const weekDays = Array.from({ length: 7 }, (_, k) => l.streak.days[(todayIdx - 6 + k + 14) % 7]);
  const litFrom = 7 - Math.min(s.streak, 7);
  const day = planDay(s.account?.createdAt);
  const steps = stepsToday(s);
  /* every figure on this row is the reader's own: the streak from the store, the review count from the same
     source /practice reads. The daily goal is a plan setting, not a claim about progress. */
  const due = dueWords(s);
  const stats = l.stats.map((x) =>
    x.id === 's1'
      ? { ...x, value: s.streak === 0 ? zero(lang).dash : new Intl.NumberFormat(lang).format(s.streak) }
      : x.id === 's3'
        ? { ...x, value: new Intl.NumberFormat(lang).format(due) }
        : x,
  );
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };
  const [sheet, setSheet] = useState(false);
  const open = () => setSheet(true);

  return (
    <Shell
      path="/learn"
      head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{l.title}</h1>}
    >
      <div className="flex flex-col gap-3">

        <section className="card p-3.5 lg:hidden">
          <div className="flex items-baseline justify-between">
            <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{streakText}</b>
            <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{l.streak.week}</span>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-1">
            {weekDays.map((d, i) => (
              /* الشريط سبعة أيام تنتهي بالنهارده: الأيام المضيئة متصلة ببعضها دائمًا، وعددها هو الرقم المكتوب فوق. */
              <span
                key={i}
                className={
                  'grid h-9 flex-1 place-items-center rounded-[9px] border text-[calc(11px*var(--ui-scale,1))] font-semibold ' +
                  (i >= litFrom
                    ? 'border-transparent bg-goldgrad text-goldInk'
                    : i === 6
                      ? 'border-gold/60 bg-surface2 text-ink2'
                      : 'border-line bg-surface2 text-ink3')
                }
              >
                {d}
              </span>
            ))}
          </div>
          {/* قاعدة السلسلة في مكانها: كيف تُبنى، وما يحدث لو فات يوم */}
          <p className="m-0 mt-2 text-[calc(9.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">
            {l.streak.rule}{' '}
            <Link to="/support" className="hit44 tap24 font-semibold text-goldBright">
              {l.streak.ruleLink}
            </Link>
          </p>
        </section>

        <div className="hidden gap-2.5 lg:grid lg:grid-cols-3">
          {stats.map((st) => (
            <div key={st.id} className="card flex flex-col items-end gap-1 p-3">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{st.label}</span>
              <b className="text-[calc(19px*var(--ui-scale,1))] font-bold leading-none text-ink">{st.value}</b>
            </div>
          ))}
        </div>

        {l.lesson.title ? (
        <section className="card border-gold/45 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <Eyebrow ar={l.lesson.dayFmtAr.replace('{d}', num(day, lang))} en={l.lesson.dayFmt.replace('{d}', num(day, lang))} />
            <span className="rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] text-ink2">{l.lesson.meta}</span>
          </div>
          <b className="mt-1.5 block text-[calc(14px*var(--ui-scale,1))] font-bold text-ink">{l.lesson.title}</b>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface3">
            <span className="block h-full rounded-full bg-goldgrad" style={{ width: `${Math.round((day / PLAN_DAYS) * 100)}%` }} />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between text-[calc(10px*var(--ui-scale,1))] text-ink3">
            <span>{l.lesson.path}</span>
            <span>{steps === 0 ? zero(lang).notStarted : l.lesson.stepsFmt.replace('{a}', num(steps, lang)).replace('{b}', num(DAY_STEPS, lang))}</span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => nav('/lesson/new-word')}
              className="h-10 rounded-[10px] bg-goldgrad px-4 text-[calc(12px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
            >
              {l.lesson.start}
            </button>
            <button
              type="button"
              onClick={() => nav('/review')}
              className="h-10 rounded-[10px] border border-line bg-surface2 px-4 text-[calc(12px*var(--ui-scale,1))] font-semibold text-ink"
            >
              {l.lesson.review}
            </button>
          </div>
        </section>
        ) : null}

        {sheet ? <StepsSheet onClose={() => setSheet(false)} /> : null}

        <div className="flex flex-col gap-3 lg:hidden">
          <WordCard say={say} />
          <Skills />
          <Review onOpen={() => nav('/review')} />
          <Upcoming onOpen={open} />
        </div>

        <div className="hidden lg:flex lg:flex-col lg:gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Upcoming onOpen={open} />
            <WordCard say={say} />
          </div>
          <div className="grid grid-cols-2 items-start gap-3">
            <Skills />
            <Review onOpen={() => nav('/review')} />
          </div>
        </div>
      </div>
      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/lesson', icon: 'book', label: t.lesson.title },
            { to: '/dictionary', icon: 'search', label: t.dictionary.title },
            { to: '/library', icon: 'layers', label: t.library.title },
            { to: '/placement', icon: 'grid', label: t.placement.title },
        ]}
      />
    </Shell>
  );
}
