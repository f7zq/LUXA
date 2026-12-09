import type { Exercise, Lesson, Review, Unit, WordLink } from './schema';
import { wordLinks } from './schema';

/* The path's data file: the lessons, the weeks, the reviews and the exercises the path is made of, and the table
   that says which words each lesson teaches. Every list starts empty and nothing here is written by hand in the
   screen: the content arrives as data, and a screen that finds no rows shows its own empty state. */

export const LESSONS: Lesson[] = [];
export const UNITS: Unit[] = [];
export const REVIEWS: Review[] = [];
export const EXERCISES: Exercise[] = [];
export const LINKS: WordLink[] = [];

/** The table, built once from the rows above. A bad row stops the build here rather than reaching a lesson. */
export const links = wordLinks(LINKS);
