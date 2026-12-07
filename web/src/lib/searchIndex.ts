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

export const SEARCH_ROWS: SearchRow[] = [
  { kind: 'word', term: 'context', gloss: 'السياق', en: { term: 'context', gloss: 'the context' }, sub: 'r1', kw: 'context سياق context', to: '/dictionary' },
  { kind: 'word', term: 'content', gloss: 'المحتوى', en: { term: 'content', gloss: 'the content' }, sub: 'r2', kw: 'content محتوى context', to: '/dictionary' },
  { kind: 'lesson', term: 'كلمات في السياق', gloss: '', en: { term: 'Words in context', gloss: '' }, sub: 'r3', kw: 'context سياق كلمات lesson', to: '/lesson/new-word' },
  { kind: 'library', term: 'كيف نتعلّم من السياق لا من الحفظ', gloss: '', en: { term: 'Learning from context, not memorising', gloss: '' }, sub: 'r4', kw: 'context سياق تعلم article', to: '/library/story' },
  { kind: 'lesson', term: 'المفردات المتشابهة', gloss: '', en: { term: 'Words that look alike', gloss: '' }, sub: 'r5', kw: 'context مفردات lesson', to: '/practice' },
];
