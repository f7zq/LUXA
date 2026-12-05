// Learning client: thin typed wrappers over the server functions (migration 003/004).
// The server is the only authority: nothing here decides locks, scores or gates; the page only renders and sends answers.
import { rpc } from '../auth/api';

export type LevelRow = { level: string; ord: number; state: 'done' | 'current' | 'locked'; total: number; done: number };
export type Overview = {
  level: string; placed: boolean;
  levels: LevelRow[];
  continue: { activity_id: string; unit: string } | null;
  reviews_due: number;
  skills: Record<string, { correct: number; total: number }>;
};
export type Today = { goal: number; done: number; streak: number };
export type StampDay = { day: string; studied: boolean; today: boolean };
export type WeekStamps = { today: string; week_start: string; streak: number; next_at: number | null; next_xp: number; days: StampDay[] };
export type UnitRow = { unit: string; total: number; done: number; passed: boolean };
export type ActivityRow = { activity_id: string; order: number; mandatory: boolean; ctype: string; title: string; open: boolean; done: boolean; fav: boolean; noted: boolean };
export type LessonCard = { activity_id: string; level: string; unit: string; ctype: string; payload: Record<string, unknown>; done: boolean; wrong: { id: string; q: string }[] | null; note: string | null; fav: boolean };
export type Question = { id: string; q: string; q_ar?: string; options?: string[] | Record<string, string>; typed?: boolean; listen?: string; hint?: string };
export type Session = { session: string; questions: Question[] };
export type PracticeFeedback = { ok: boolean; answer: string; explanation: string; breath: boolean };
export type ReviewItem = { item_id: string; streak: number; lapses: number; word: string; ar: string; ipa?: string; due_at: string };
export type ReviewDue = { cap: number; total_due: number; items: ReviewItem[] };
export type ReviewAnswer = { streak: number; mastered: boolean; stubborn: boolean; card?: { word: string; ar: string; ipa?: string; explanation?: string; example?: string }; due_at: string };
export type Weakest = { words: { item_id: string; lapses: number; word: string; ar: string }[]; skill: string | null };
export type MistakeRow = { item_id: string; kind: string; qtype: string | null; given: string | null; at: string; word: string | null; ar: string | null };
export type SubmitResult = {
  kind: string; score: number; done?: boolean; passed?: boolean; level_done?: boolean; breath?: boolean;
  next?: string | null; next_level?: string; level?: string; weak?: string[];
  review?: { id: string; item: string; q: string; answer: string; explanation: string; given: string | null; ok: boolean }[];
};

export type FlashCard = { word: string; ar: string; pos: string | null; ipa: string | null; level: string | null; theme: string | null; def: string | null; expl: string | null; ex: unknown[]; known: boolean };
export type FlashMeta = { levels: string[]; themes: string[] };
export const flashDeck = (level = '', theme = '') => rpc('flash_deck', { p_level: level || null, p_theme: theme || null }) as Promise<{ items: FlashCard[]; known: number; total: number }>;
export const flashMark = (word: string, known: boolean) => rpc('flash_mark', { p_word: word, p_known: known }) as Promise<{ known: number; seen: number }>;
export const flashThemes = () => rpc('flash_themes') as Promise<FlashMeta>;

export type SpeedQuestion = { id: number; w: string; o: string[] };
export type SpeedRun = { run: number; ends_at: string; questions: SpeedQuestion[] };
export type SpeedResult = { correct: number; answered: number; score: number; best: number | null };
export const speedStart = () => rpc('speed_start', { p_seconds: 60, p_n: 20 }) as Promise<SpeedRun>;
export const speedAnswer = (run: number, qid: number, choice: number) => rpc('speed_answer', { p_run: run, p_qid: qid, p_choice: choice }) as Promise<{ ok: boolean; right: number }>;
export const speedFinish = (run: number) => rpc('speed_finish', { p_run: run }) as Promise<SpeedResult>;

export type QRow = { id: number; title: string; at: string; closed: boolean; mine: boolean; author: { username: string; name: string }; answers: number; accepted: boolean };
export type QAnswerRow = { id: number; body: string; at: string; author: { username: string; name: string }; mine: boolean; accepted: boolean; score: number; voted: number | null };
export type QDetail = { id: number; title: string; body: string; at: string; closed: boolean; mine: boolean; author: { username: string; name: string }; answers: QAnswerRow[] };
export const qAsk = (title: string, body: string, activity?: string) => rpc('q_ask', { p_title: title, p_body: body, p_activity: activity ?? null }) as Promise<{ id: number }>;
export const qList = (mine = false) => rpc('q_list', { p_limit: 30, p_mine: mine }) as Promise<{ items: QRow[] }>;
export const qGet = (id: number) => rpc('q_get', { p_id: id }) as Promise<QDetail>;
export const qAnswer = (id: number, body: string) => rpc('q_answer', { p_id: id, p_body: body }) as Promise<{ id: number }>;
export const qVote = (answer: number, value: number) => rpc('q_vote', { p_answer: answer, p_value: value }) as Promise<{ score: number; voted: number }>;
export const qAccept = (answer: number) => rpc('q_accept', { p_answer: answer }) as Promise<void>;

export type CompLevel = { level: string; total: number; right: number; pct: number };
export type CompResult = { levels: CompLevel[]; recommended: string; my_level: string };
export const compStart = () => rpc('comp_start') as Promise<Session>;
export const compSubmit = (session: string, answers: Record<string, string>) => rpc('comp_submit', { p_session: session, p_answers: answers }) as Promise<CompResult>;

export const learnOverview = () => rpc('learn_overview') as Promise<Overview>;
export const learnToday = () => rpc('learn_today') as Promise<Today>;
export const weekStamps = () => rpc('week_stamps') as Promise<WeekStamps>;
export const learnUnits = (level: string) => rpc('learn_units', { p_level: level }) as Promise<UnitRow[]>;
export const learnUnit = (level: string, unit: string) => rpc('learn_unit', { p_level: level, p_unit: unit }) as Promise<ActivityRow[]>;
export const learnOpen = (activity: string) => rpc('learn_open', { p_activity: activity }) as Promise<LessonCard>;
export const learnStart = (activity: string) => rpc('learn_start', { p_activity: activity }) as Promise<Session>;
export const practiceStart = (activity: string) => rpc('practice_start', { p_activity: activity }) as Promise<Session>;
export const practiceAnswer = (session: string, qid: string, answer: string) => rpc('practice_answer', { p_session: session, p_qid: qid, p_answer: answer }) as Promise<PracticeFeedback>;
export const testTouch = (session: string) => rpc('test_touch', { p_session: session }) as Promise<void>;
export const testLeave = (session: string) => rpc('test_leave', { p_session: session }) as Promise<void>;
export const testStart = (kind: 'unit' | 'exam' | 'placement', level: string, unit?: string) => rpc('test_start', { p_kind: kind, p_level: level, p_unit: unit ?? null }) as Promise<Session>;
export const testSubmit = (session: string, answers: Record<string, string>) => rpc('test_submit', { p_session: session, p_answers: answers }) as Promise<SubmitResult>;
export const testRetry = (session: string) => rpc('test_retry', { p_session: session }) as Promise<Session>;
export const reviewDue = () => rpc('review_due') as Promise<ReviewDue>;
export const reviewAnswer = (item: string, correct: boolean) => rpc('review_answer', { p_item: item, p_correct: correct }) as Promise<ReviewAnswer>;
export const weakest = () => rpc('weakest') as Promise<Weakest>;
export const weakestPractice = () => rpc('weakest_practice') as Promise<Session>;
export const placementEasier = () => rpc('placement_easier') as Promise<{ level: string }>;
export const mistakesList = () => rpc('mistakes_list') as Promise<MistakeRow[]>;
export const noteSet = (activity: string, body: string) => rpc('note_set', { p_activity: activity, p_body: body }) as Promise<void>;
export const favToggle = (activity: string) => rpc('fav_toggle', { p_activity: activity }) as Promise<boolean>;

export type DrillKind = 'spelling' | 'listen' | 'sentence';
export type Drill = { id: number; kind: DrillKind; ar?: string; ipa?: string; letters?: number; say?: string; sentence?: string };
export type DrillCheck = { ok: boolean; answer: string };
export const drillNew = (k: DrillKind) => rpc('drill_new', { p_kind: k }) as Promise<Drill>;
export const drillCheck = (id: number, text: string) => rpc('drill_check', { p_id: id, p_text: text }) as Promise<DrillCheck>;
export type SquadItem = { username: string; name: string; body: string; mine: boolean; voted: boolean; votes: number };
export type SquadDay = { found: boolean; word?: string; ar?: string; ipa?: string; bot?: string; mine?: string | null; writers?: number; items?: SquadItem[] };
export const squadToday = () => rpc('squad_today') as Promise<SquadDay>;
export const squadSubmit = (text: string) => rpc('squad_submit', { p_text: text });
export const squadVote = (username: string) => rpc('squad_vote', { p_username: username });

export type CurriculumToday = {
  active: boolean; reason?: string; started_on?: string; day?: number; passed_days?: number; passed_today?: boolean;
  available?: boolean; can_start_test?: boolean; next_unlock_at?: string;
  items?: { activity_id: string; title: string; done: boolean; open?: boolean }[];
};
export const curriculumToday = () => rpc('curriculum_today') as Promise<CurriculumToday>;
export const curriculumDayView = (day: number) => rpc('curriculum_day_view', { p_day: day }) as Promise<CurriculumToday>;
export const curriculumDayStart = () => rpc('curriculum_day_start') as Promise<Session>;
export const curriculumDaySubmit = (session: string, answers: Record<string, string>) =>
  rpc('curriculum_day_submit', { p_session: session, p_answers: answers }) as Promise<SubmitResult>;
