// Content and search (migration 068): the dictionary, the library and one search over both plus the lessons.
// Every answer, every ranking and every "not found" comes from the server; the pages only render what arrives.
import { rpc } from '../auth/api';

export type Example = { en: string; ar?: string | null };
export type DictItem = { word: string; ar: string | null; pos: string | null; ipa: string | null; level: string | null; theme: string | null; expl: string | null; def: string | null; examples: Example[] };
export type Lookup = { found: boolean; items: DictItem[] };
export type WeekWord = { found: boolean; week?: string; word?: string; ar?: string; pos?: string; ipa?: string; level?: string; expl?: string; def?: string; examples?: Example[] };
export type LibItem = { slug: string; kind: string; title: string; title_en: string | null; level: string | null; minutes: number | null; published: boolean };
export type LibFull = { found: boolean; slug?: string; kind?: string; title?: string; title_en?: string | null; level?: string | null; minutes?: number | null; body?: string | null; body_en?: string | null; published?: boolean };
export type SearchHit = { kind: string; title: string; excerpt: string; href: string; rank: number };
export type SearchHitOrSuggestion = SearchHit & { suggestion?: boolean };
export type SearchRes = { q: string; items: SearchHit[]; suggestions: SearchHitOrSuggestion[]; correction: string | null };

export const dictionaryLookup = (word: string) => rpc('dictionary_lookup', { p_word: word }) as Promise<Lookup>;
export const wordOfWeek = () => rpc('word_of_week') as Promise<WeekWord>;
export const libraryList = (kind: string | null = null, level: string | null = null) => rpc('library_list', { p_kind: kind, p_level: level }) as Promise<{ items: LibItem[] }>;
export const libraryItem = (slug: string) => rpc('library_item', { p_slug: slug }) as Promise<LibFull>;
export const searchAll = (q: string) => rpc('search', { p_q: q }) as Promise<SearchRes>;
