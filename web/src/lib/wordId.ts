import type { Word } from '../store';

/* A word's identity: written in the content, never derived from its spelling. Correcting a letter later must not
   move the identity and take the reader's progress with it.

   The derivation below exists for one job only, the migration of the words already on a device, where the text is
   all there is to go on. It is a fixed hash, so the same word gives the same value on every device and in every
   browser, which is what keeps a reader's words from splitting in two when the store is opened somewhere else. */
export function derivedWordId(text: string): string {
  const s = text.trim().toLowerCase();
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return 'w' + h.toString(16).padStart(8, '0');
}

/** The one way to read a word's identity: what the content says, and the derived value only when the word came from
    a store written before identities existed. */
export function wordId(w: Pick<Word, 'id' | 'word'>): string {
  return w.id && w.id.trim() ? w.id : derivedWordId(w.word);
}
