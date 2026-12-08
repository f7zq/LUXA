import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { count, num } from '../lib/numbers';
import { dueWords, planDay } from '../lib/progress';

/* The learning sentences carry numbers, and a number in a sentence is a claim about this account. Each one is a
   template filled from the store, so a new account reads day 1 and zero words instead of a sample. */
function useLive() {
  const { s } = useStore();
  const day = planDay(s.account?.createdAt);
  const due = dueWords(s);
  const done = s.lessonsDone.length;
  return { day, due, done };
}

/* كل قسم في التعريف له شاشته: الاختيار لا يبقى في التخزين، بل يظهر في أول بطاقة بعد التعريف ويفتح ما يخصه. */
const PICK_SCREEN: Record<number, string> = {
  0: '/library',
  1: '/practice',
  2: '/rooms',
  3: '/dictionary',
  4: '/games',
  5: '/communities',
};

function usePicks(): number[] {
  const [picks] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem('luxa.onboarding.v1');
      const kept = raw ? JSON.parse(raw) : null;
      return Array.isArray(kept?.interests) ? kept.interests : [];
    } catch {
      return [];
    }
  });
  return picks;
}

export function LearningLine() {
  const { t, lang } = useI18n();
  const { day, due, done } = useLive();
  const picks = usePicks();
  const picked = (
    <div className="mb-3 flex flex-wrap items-center gap-1.5">
      <span className="text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">{t.side.picksLead}</span>
      {picks.map((i) => (
        <Link
          key={i}
          to={PICK_SCREEN[i] ?? '/learn'}
          className="rounded-full border border-line bg-surface2 px-2.5 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2"
        >
          {t.onboarding.interests[i] ?? ''}
        </Link>
      ))}
    </div>
  );
  /* with nothing behind it there is no progress to describe: the line becomes one clear way in */
  if (day <= 1 && due === 0 && done === 0) {
    return (
      <>
        <Link
          to="/learn"
          className="mb-3 flex h-10 items-center justify-center rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
        >
          {t.side.startFirst}
        </Link>
        {picks.length ? picked : null}
      </>
    );
  }
  return (
    <>
      <p className="mb-3 text-meta leading-[1.8] text-ink3">
        {due === 0
          ? t.side.learningFmtZero.replace('{d}', num(day, lang))
          : t.side.learningFmt
              .replace('{d}', num(day, lang))
              .replace('{n}', count(due, lang, t.side.wordForms))}
      </p>
      {picks.length ? picked : null}
    </>
  );
}

export function LessonSub() {
  const { t, lang } = useI18n();
  const { due } = useLive();
  /* zero is not "0 words" in Arabic: it gets its own sentence */
  if (due === 0) return <>{t.lesson.hero.subNone}</>;
  return <>{t.lesson.hero.subFmt.replace('{n}', count(due, lang, t.side.wordForms))}</>;
}

export function LessonStep() {
  const { t, lang } = useI18n();
  const { done } = useLive();
  if (!t.lesson.hero.stepFmt) return null;
  return (
    <>
      {t.lesson.hero.stepFmt
        .replace('{a}', num(Math.min(done + 1, 12), lang))
        .replace('{b}', num(12, lang))}
    </>
  );
}

export function LessonReview() {
  const { t, lang } = useI18n();
  const { due } = useLive();
  if (due === 0) return <>{t.lesson.hero.reviewNone}</>;
  return <>{t.lesson.hero.reviewFmt.replace('{n}', count(due, lang, t.side.wordFormsAcc))}</>;
}

export function SuggestNote() {
  const { t, lang } = useI18n();
  const { due } = useLive();
  if (due === 0) return <>{t.practice.suggest.noteNone}</>;
  return <>{t.practice.suggest.noteFmt.replace('{n}', count(due, lang, t.side.wordForms))}</>;
}
