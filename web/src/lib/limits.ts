import { useStored } from './useStored';
import type { PlanId } from './prices';

/* The four limits each plan carries are the owner's to set, exactly like the prices. Nothing here holds a
   default number: a field he leaves empty means the plan carries no limit on that row, and every screen that
   shows a limit reads it from here so the admin editor and the subscription screen never disagree.
   They live on the device, because this build has no server behind it. */

export type LimitKey = 'lessons' | 'reviews' | 'library' | 'games';

export const LIMIT_KEYS: LimitKey[] = ['lessons', 'reviews', 'library', 'games'];

export type PlanLimit = Record<LimitKey, number | null>;

export type PlanLimits = Record<PlanId, PlanLimit>;

export const LIMITS_KEY = 'luxa-plan-limits';

const blank = (): PlanLimit => ({ lessons: null, reviews: null, library: null, games: null });

export const NO_LIMITS: PlanLimits = { m1: blank(), m2: blank(), y1: blank(), kids: blank() };

export function useLimits() {
  return useStored<PlanLimits>(LIMITS_KEY, NO_LIMITS);
}

/* The free tier is not a plan anyone buys, so it has no admin field: its row is the one the owner approved,
   written once here and shown on the subscription screen. */
export const FREE_LIMITS: Record<LimitKey, 'firstUnit' | number> = {
  lessons: 'firstUnit',
  reviews: 3,
  library: 1,
  games: 3,
};

/* The same values, read without a hook, for the store: the guard that stops an action has to see the numbers the
   admin set, and it runs outside React. */
export function readLimits(): PlanLimits {
  try {
    const raw = window.localStorage.getItem(LIMITS_KEY);
    return raw ? { ...NO_LIMITS, ...(JSON.parse(raw) as PlanLimits) } : NO_LIMITS;
  } catch {
    return NO_LIMITS;
  }
}

/* How many times a day-counting activity has already happened, read off the point log the build keeps. */
export function usedToday(log: { label?: string; at: string }[] | undefined, label: 'game' | 'practice'): number {
  const today = new Date().toISOString().slice(0, 10);
  return (log ?? []).filter((e) => e.label === label && e.at.slice(0, 10) === today).length;
}
