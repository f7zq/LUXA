import type { State } from '../store';

/* The words the games are played on. They come from the same vocabulary the rest of the app teaches, and the
   reader's own collected words join the deck, so a game never asks about a word the product does not use. */
export type GameWord = { word: string; ar: string; en: string; sentence: string };

export const BASE_WORDS: GameWord[] = [
  { word: 'gather', ar: 'يجمع', en: 'to bring things together', sentence: 'She gathered the cards from the table.' },
  { word: 'unless', ar: 'إلا إذا', en: 'except if', sentence: 'We will walk unless it rains.' },
  { word: 'although', ar: 'رغم أن', en: 'even though', sentence: 'Although it was late, she kept reading.' },
  { word: 'harvest', ar: 'يحصد', en: 'to collect a crop', sentence: 'They harvest the wheat in summer.' },
  { word: 'station', ar: 'محطة', en: 'a stop on a line', sentence: 'The train left the station slowly.' },
  { word: 'wooden', ar: 'خشبي', en: 'made of wood', sentence: 'The seats were wooden and cold.' },
  { word: 'slowly', ar: 'ببطء', en: 'not fast', sentence: 'She read the letter slowly.' },
  { word: 'bargain', ar: 'صفقة رابحة', en: 'something at a lower price', sentence: 'That coat was a real bargain.' },
];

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
