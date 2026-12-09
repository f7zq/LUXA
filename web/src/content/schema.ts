/* The content's own shapes, before any screen reads them: a lesson, the week it sits in, the review that closes a
   week or a level, the exercise that asks the question, and the one table that says which words a lesson teaches.

   Nothing here is copy and nothing here is a second word shape: the content file fills these in, the dictionary
   supplies the words, and the screens read both. A lesson carries no word list of its own, so a word can be taught
   twice without being stored twice, and the weekly review asks the table what the week held instead of asking every
   word which lesson it came from. */

export type LessonKind = 'vocab' | 'letters' | 'reading' | 'numbers' | 'rhythm' | 'review' | 'test';

/** One day of the path. The reader meets ten words in a vocabulary lesson and none in the foundation's other four
    kinds, which is why the word count is written here rather than counted from the table. */
export type Lesson = {
  id: string;
  unitId: string;
  /** 1..7, the day of the week it falls on */
  order: number;
  kind: LessonKind;
  title: string;
  /** one sentence, the thing the lesson is for */
  goal: string;
  minutes: number;
  wordCount: number;
  exerciseIds: string[];
};

export type WordRole = 'new' | 'review';

/** One word met in one lesson, and the place it took there. */
export type WordLink = {
  lessonId: string;
  wordId: string;
  /** 1..10, the order the reader meets the words in */
  position: number;
  role: WordRole;
};

/** The ten words of a lesson, and the seven lessons of a week. Both are counted here and nowhere else. */
export const DAY_WORDS = 10;
export const UNIT_DAYS = 7;
export const WEEKS_PER_LEVEL = 11;

export type WordLinks = {
  rows: WordLink[];
  /** a lesson's words, in the order they are met */
  lesson(lessonId: string): WordLink[];
  /** every place a word is taught or brought back, across lessons */
  word(wordId: string): WordLink[];
  /** the part a word played in one lesson, or undefined when the lesson never met it */
  role(lessonId: string, wordId: string): WordRole | undefined;
  /** the words of a set of lessons, once each, in the order they are met: what the weekly review asks for */
  week(lessonIds: string[]): string[];
};

const linkKey = (lessonId: string, wordId: string) => lessonId + '\u0000' + wordId;

/* The table is built from its rows once and read many times. A bad row stops the build instead of reaching a screen:
   a word linked to the same lesson twice, two words fighting for one position, or a position outside the ten days
   would each turn into a lesson that shows the wrong number of words, and nothing downstream could tell. */
export function wordLinks(rows: WordLink[]): WordLinks {
  const byLesson = new Map<string, WordLink[]>();
  const byWord = new Map<string, WordLink[]>();
  const seen = new Set<string>();

  for (const row of rows) {
    if (!row.lessonId || !row.wordId) throw new Error('a link needs both a lesson and a word');
    const key = linkKey(row.lessonId, row.wordId);
    if (seen.has(key)) throw new Error(`the word ${row.wordId} is linked to ${row.lessonId} twice`);
    seen.add(key);
    if (row.role !== 'new' && row.role !== 'review') throw new Error(`${row.lessonId}: ${row.wordId} has no role`);
    if (!Number.isInteger(row.position) || row.position < 1 || row.position > DAY_WORDS) {
      throw new Error(`${row.lessonId}: position ${row.position} is outside 1..${DAY_WORDS}`);
    }
    const ofLesson = byLesson.get(row.lessonId) ?? [];
    if (ofLesson.some((r) => r.position === row.position)) {
      throw new Error(`${row.lessonId} has two words at position ${row.position}`);
    }
    ofLesson.push(row);
    byLesson.set(row.lessonId, ofLesson);
    const ofWord = byWord.get(row.wordId) ?? [];
    ofWord.push(row);
    byWord.set(row.wordId, ofWord);
  }

  for (const list of byLesson.values()) list.sort((a, b) => a.position - b.position);
  for (const list of byWord.values()) list.sort((a, b) => a.lessonId.localeCompare(b.lessonId) || a.position - b.position);

  const roleIndex = new Map<string, WordRole>();
  for (const row of rows) roleIndex.set(linkKey(row.lessonId, row.wordId), row.role);

  return {
    rows,
    lesson: (lessonId) => byLesson.get(lessonId) ?? [],
    word: (wordId) => byWord.get(wordId) ?? [],
    role: (lessonId, wordId) => roleIndex.get(linkKey(lessonId, wordId)),
    week: (lessonIds) => {
      const out: string[] = [];
      const taken = new Set<string>();
      for (const lessonId of lessonIds) {
        for (const row of byLesson.get(lessonId) ?? []) {
          if (taken.has(row.wordId)) continue;
          taken.add(row.wordId);
          out.push(row.wordId);
        }
      }
      return out;
    },
  };
}

export type UnitCellKind = 'lesson' | 'review' | 'test';

/** One day of a week: a lesson, or the review and the test that close a level. */
export type UnitCell = { kind: UnitCellKind; ref: string };

/** One week: seven days, and the last week of a level has five lessons and two days that are not lessons. */
export type Unit = {
  id: string;
  levelId: string;
  /** 1..11 inside its level */
  week: number;
  title: string;
  goal: string;
  cells: UnitCell[];
};

/** What a week of that number holds. The last week is five lessons, a review and a test, which is what makes a
    level 75 lessons rather than 77. */
export function unitShape(week: number): UnitCellKind[] {
  const lesson = 'lesson' as const;
  if (week === WEEKS_PER_LEVEL) return [lesson, lesson, lesson, lesson, lesson, 'review', 'test'];
  return Array.from({ length: UNIT_DAYS }, () => lesson);
}

export function checkUnit(unit: Unit): Unit {
  if (!unit.id || !unit.levelId) throw new Error('a week needs its own id and its level');
  if (!Number.isInteger(unit.week) || unit.week < 1 || unit.week > WEEKS_PER_LEVEL) {
    throw new Error(`${unit.id}: week ${unit.week} is outside 1..${WEEKS_PER_LEVEL}`);
  }
  if (unit.cells.length !== UNIT_DAYS) throw new Error(`${unit.id}: a week holds ${UNIT_DAYS} days, not ${unit.cells.length}`);
  const shape = unitShape(unit.week);
  unit.cells.forEach((cell, i) => {
    if (!cell.ref) throw new Error(`${unit.id}: day ${i + 1} points at nothing`);
    if (cell.kind !== shape[i]) throw new Error(`${unit.id}: day ${i + 1} is a ${cell.kind}, and week ${unit.week} expects a ${shape[i]}`);
  });
  return unit;
}

export type ReviewScope = 'week' | 'level';

/** The same object closes a week and a level; only the scope widens. */
export type Review = {
  id: string;
  unitId: string;
  scope: ReviewScope;
  questionIds: string[];
};

/* The five kinds a word lesson asks, and the six the foundation asks: naming a letter, isolating a sound, telling a
   close pair apart, blending sounds, splitting a word, and reading a word the reader has not met. */
export type ExerciseKind =
  | 'meaning'
  | 'sentence'
  | 'listening'
  | 'order'
  | 'spelling'
  | 'letter'
  | 'isolation'
  | 'pair'
  | 'blending'
  | 'segmenting'
  | 'reading';

/** An exercise belongs to a lesson or to a review, never to both and never to neither. */
type ExerciseOwner = { lessonId: string; reviewId?: never } | { reviewId: string; lessonId?: never };

export const CHOICES = 4;

/** The kinds whose question is heard rather than read: the clip is the question, and the four written choices are
    the answer. Spelling is dictation: the word is heard and the right spelling is picked from four. Nothing in the
    app asks a reader to speak, because nothing here measures a spoken answer yet. */
export const HEARD_KINDS: ExerciseKind[] = ['listening', 'reading', 'blending', 'spelling'];

/** One question. Four choices, exactly, and the index of the right one among them. */
export type Exercise = ExerciseOwner & {
  id: string;
  kind: ExerciseKind;
  /** what the reader is asked to do. In the heard kinds the question itself is the clip, not this line. */
  prompt: string;
  choices: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanationAr: string;
  explanationEn: string;
  /** the word the question measures; absent in the lessons that teach no words */
  wordId?: string;
  /** the letter, sound or number it measures instead of a word. One target, never two: a question that measured a
      word and a sound at once could not be counted in either place. */
  itemId?: string;
  /** the clip the question plays, when it plays one. Where the audio lives is not decided here. */
  audioKey?: string;
  skill: string;
};

export function checkExercise(exercise: Exercise): Exercise {
  if (exercise.choices.length !== CHOICES) throw new Error(`${exercise.id}: ${exercise.choices.length} choices, and every exercise offers ${CHOICES}`);
  if (!Number.isInteger(exercise.answerIndex) || exercise.answerIndex < 0 || exercise.answerIndex >= CHOICES) {
    throw new Error(`${exercise.id}: answer ${exercise.answerIndex} is not one of the ${CHOICES} choices`);
  }
  if (!!exercise.lessonId === !!exercise.reviewId) throw new Error(`${exercise.id} belongs to one lesson or one review, not both and not neither`);
  if (exercise.wordId && exercise.itemId) throw new Error(`${exercise.id} measures a word and an item at once`);
  if (HEARD_KINDS.includes(exercise.kind) && !exercise.audioKey) throw new Error(`${exercise.id} is a ${exercise.kind} question with no clip to play`);
  return exercise;
}

/** What an answer is about. The foundation's lessons answer about a letter, a sound or a number, never a word. */
export type AttemptItem = 'letter' | 'word' | 'sound' | 'number' | 'sentence' | 'lesson';

/** One answer, one row. Mastery is counted from these rows and never stored: three right answers on three different
    days, which is why the day is written here instead of being read back out of the timestamp. */
export type Attempt = {
  id: string;
  at: string;
  /** the calendar day, YYYY-MM-DD, in the reader's own timezone */
  day: string;
  lessonId: string;
  wordId?: string;
  item: AttemptItem;
  correct: boolean;
  errorKind?: string;
};
