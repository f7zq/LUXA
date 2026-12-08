import type { State } from '../store';

/* The numbers the learning screens show are counted, not written: the day comes from when the account was made,
   the steps from what happened today, and the due words from what the reader has actually collected. A new
   account therefore reads day 1, step 0, and zero words. */
export const PLAN_DAYS = 90;
export const DAY_STEPS = 11;

export function planDay(createdAt: string | null | undefined): number {
  if (!createdAt) return 1;
  const days = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000) + 1;
  return Math.min(Math.max(days, 1), PLAN_DAYS);
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function dayOf(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Words waiting for review: what the reader skipped or missed and has not mastered yet. */
export function dueWords(s: State): number {
  const seen = new Set<string>();
  for (const w of [...s.wordsSkipped, ...s.mistakes]) if (!s.wordsLearned.some((x) => x.word === w.word)) seen.add(w.word);
  return seen.size;
}

/** Steps finished today, counted from the lesson steps the reader completed (a word learned, a lesson finished).
    Games and reviews earn points but they are not lesson steps, so they cannot move this number. */
export function stepsToday(s: State): number {
  const today = todayKey();
  return Math.min((s.stepLog ?? []).filter((p) => dayOf(p.at) === today).length, DAY_STEPS);
}
