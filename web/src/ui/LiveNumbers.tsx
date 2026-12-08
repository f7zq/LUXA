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

export function LearningLine() {
  const { t, lang } = useI18n();
  const { day, due, done } = useLive();
  /* with nothing behind it there is no progress to describe: the line becomes one clear way in */
  if (day <= 1 && due === 0 && done === 0) {
    return (
      <Link
        to="/learn"
        className="mb-3 flex h-10 items-center justify-center rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk shadow-goldBtn"
      >
        {t.side.startFirst}
      </Link>
    );
  }
  return (
    <p className="mb-3 text-meta leading-[1.8] text-ink3">
      {due === 0
        ? t.side.learningFmtZero.replace('{d}', num(day, lang))
        : t.side.learningFmt
            .replace('{d}', num(day, lang))
            .replace('{n}', count(due, lang, t.side.wordForms))}
    </p>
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
