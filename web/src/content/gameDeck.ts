import type { State } from '../store';

/* The words the games are played on. They come from the same vocabulary the rest of the app teaches, and the
   reader's own collected words join the deck, so a game never asks about a word the product does not use. */
export type GameWord = { word: string; ar: string; en: string; sentence: string };

export const BASE_WORDS: GameWord[] = [];

export function deck(s: State): GameWord[] {
  const own: GameWord[] = [...s.wordsLearned, ...s.wordsSaved].map((w) => ({
    word: w.word,
    ar: w.ar,
    en: w.en,
    sentence: BASE_WORDS.find((b) => b.word === w.word)?.sentence ?? `The word ${w.word} is worth keeping.`,
  }));
  const all = [...own, ...BASE_WORDS];
  return all.filter((w, i) => all.findIndex((x) => x.word === w.word) === i);
}

export function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
