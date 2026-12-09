import type { Word } from '../store';
import { wordId } from './wordId';
import type { Unit, WordLinks } from '../content/schema';

/* Reading the lesson-word table for a screen: which words a lesson teaches and in what order, what is still ahead
   in it, and the four choices an exercise offers. Nothing here invents a word: a lesson with no rows comes back
   empty, and the screen shows its own empty state. */

export const CHOICE_COUNT = 4;

/** The words the content holds, reachable by the identity the table speaks in. */
export function indexWords(words: Word[]): Map<string, Word> {
  const byId = new Map<string, Word>();
  for (const w of words) byId.set(wordId(w), w);
  return byId;
}

/** The words of one lesson, in the order the reader meets them. */
export function lessonWords(lessonId: string, links: WordLinks, byId: Map<string, Word>): Word[] {
  if (!lessonId) return [];
  return links.lesson(lessonId).flatMap((row) => {
    const w = byId.get(row.wordId);
    return w ? [w] : [];
  });
}

/** The words of one lesson that come after the one the reader is on, so the list stays the rest of the lesson. */
export function aheadOf(lessonId: string, current: Word, links: WordLinks, byId: Map<string, Word>): Word[] {
  const now = wordId(current);
  const rows = links.lesson(lessonId);
  const at = rows.findIndex((row) => row.wordId === now);
  return rows.slice(at < 0 ? 0 : at + 1).flatMap((row) => {
    const w = byId.get(row.wordId);
    return w && wordId(w) !== now ? [w] : [];
  });
}

/** The words of a whole week, once each, in the order they are met: the pool an exercise draws its choices from. */
export function unitWords(unit: Unit, links: WordLinks, byId: Map<string, Word>): Word[] {
  const lessonIds = unit.cells.filter((cell) => cell.kind === 'lesson').map((cell) => cell.ref);
  return links.week(lessonIds).flatMap((id) => {
    const w = byId.get(id);
    return w ? [w] : [];
  });
}

/** Four choices, the word itself first and the three that follow it in the week: from the same week's words, as the
    exercise shape asks, and the same four on every render so a reader can look again at what they saw. */
export function choices(word: Word, pool: Word[]): Word[] {
  const out: Word[] = [word];
  if (pool.length === 0) return out;
  const at = pool.findIndex((w) => wordId(w) === wordId(word));
  for (let step = 1; out.length < CHOICE_COUNT && step <= pool.length; step += 1) {
    const w = pool[(Math.max(0, at) + step) % pool.length];
    if (wordId(w) !== wordId(word)) out.push(w);
  }
  return out;
}

/** The rows of the table that point at a word the content does not hold. Empty is the only healthy answer: a row
    without its word is a lesson that would show fewer words than it teaches, and nothing on the screen could say
    which one is missing. */
export function unresolved(links: WordLinks, byId: Map<string, Word>): { lessonId: string; wordId: string }[] {
  return links.rows.filter((row) => !byId.has(row.wordId)).map((row) => ({ lessonId: row.lessonId, wordId: row.wordId }));
}
