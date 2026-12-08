import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useStore } from '../store';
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
  const { t } = useI18n();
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
      {t.side.learningFmt.replace('{d}', String(day)).replace('{n}', String(due))}
    </p>
  );
}

export function LessonSub() {
  const { t } = useI18n();
  const { due } = useLive();
  /* zero is not "0 words" in Arabic: it gets its own sentence */
  if (due === 0) return <>{t.lesson.hero.subNone}</>;
  return <>{t.lesson.hero.subFmt.replace('{n}', String(due))}</>;
}

export function LessonStep() {
  const { t } = useI18n();
  const { done } = useLive();
  return <>{t.lesson.hero.stepFmt.replace('{a}', String(Math.min(done + 1, 12))).replace('{b}', '12')}</>;
}

export function LessonReview() {
  const { t } = useI18n();
  const { due } = useLive();
  return <>{t.lesson.hero.reviewFmt.replace('{n}', String(due))}</>;
}

export function SuggestNote() {
  const { t } = useI18n();
  const { due } = useLive();
  if (due === 0) return <>{t.practice.suggest.noteNone}</>;
  return <>{t.practice.suggest.noteFmt.replace('{n}', String(due))}</>;
}
