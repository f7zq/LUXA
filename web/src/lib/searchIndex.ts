/* The content a search can reach, in one place: the search page and the field in the top bar read the same list,
   so a word typed in the bar finds exactly what the page would find. Each row carries its own English wording,
   because an English screen has to show English results. */

export type Kind = 'word' | 'lesson' | 'library';

export type SearchRow = {
  kind: Kind;
  term: string;
  gloss: string;
  en: { term: string; gloss: string };
  /** The dictionary key that describes the row under its title. */
  sub: string;
  /** What the row matches on, in both languages. */
  kw: string;
  to: string;
};

export const KINDS: Kind[] = ['word', 'lesson', 'library'];

/* Nothing is indexed up front. The only rows a search can reach are the words this browser actually keeps, so a
   search with nothing to find says so instead of showing a result nobody wrote. */
export function wordRows(words: { word: string; phonetic?: string; ar: string; en: string }[]): SearchRow[] {
  const seen = new Set<string>();
  const rows: SearchRow[] = [];
  for (const w of words) {
    const key = w.word.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    rows.push({
      kind: 'word',
      term: w.word,
      gloss: w.ar,
      en: { term: w.word, gloss: w.en },
      sub: 'kind_word',
      kw: [w.word, w.ar, w.en, w.phonetic ?? ''].join(' ').toLowerCase(),
      to: '/dictionary',
    });
  }
  return rows;
}

