import type { Word } from '../store';

/* The vocabulary the path teaches, one row per word, each carrying the identity the content gives it. It starts
   empty: the words arrive as data, and a screen that finds none shows its own empty state instead of a sample.
   The dictionary, the lessons and the games all read these rows, so a word is written once. */

export const WORDS: Word[] = [];
