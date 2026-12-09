import { makeCredential, checkCredential, normalizeContact } from './accountCrypto';
import { isThemeChoice, type ThemeChoice } from './theme';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { kidsMode } from './lib/kidsPlan';
import { forgetStressData } from './content/stress';
import { FREE_LIMITS, readLimits, usedToday } from './lib/limits';
import { DEMO_ACCOUNT } from './content/demoAccount';

/* Shared client-side state for the whole build. There is no server: everything a screen changes lands here,
   every other screen reads it back, and the whole thing is kept in this browser so a reload does not lose it.
   Sample content (names, posts, conversations, notifications) stays in the dictionary and is never copied in
   here, so switching language re-reads it in the new language; only what the reader does is stored. */

const KEY = 'luxa.store.v1';

export type VerificationStatus = 'unverified' | 'pending' | 'verified';
export type Account = { contact: string; kind: 'email' | 'phone'; salt: string; hash: string; code: string; expiresAt: number; contactConfirmed: boolean; profileComplete: boolean; guardianConsentAt: string | null; createdAt: string | null };

export type Plan = 'free' | 'plus' | 'teen';

/* A word's identity is written in the content, never derived from its spelling: correcting a letter later must not
   move the identity and take the reader's progress with it. The derived form below exists for one job only, the
   migration of the words already on a device, where the text is all there is to go on. */
export type WordKind = 'noun' | 'verb' | 'adjective' | 'particle';

/** A word the reader met, kept with its meaning so every screen can show it again without asking a server. */
export type Word = {
  /** the stable identity the content carries; absent only on a word written before identities existed */
  id?: string;
  word: string;
  phonetic: string;
  ar: string;
  en: string;
  /** a short definition in English */
  definition?: string;
  example?: string;
  exampleAr?: string;
  level?: string;
  kind?: WordKind;
  audioKey?: string;
  image?: string;
  imageAlt?: string;
  at?: string;
};

/** FNV-1a over the trimmed, lowercased text: one word gives one value on every device and in every browser, which
    is what keeps a reader's words from splitting in two when the same store is opened somewhere else. */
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
export function wordId(w: { id?: string; word: string }): string {
  return w.id && w.id.trim() ? w.id : derivedWordId(w.word);
}

export type OwnPost = { id: string; body: string; at: string; likes: number; comments: number; liked: boolean; saved: boolean };
export type Comment = { id: string; key: string; body: string; mentions: string[]; at: string; replyTo?: string; replyToName?: string };
/* A message sent as a reply carries the id of the message it answers, so the thread can gather the answers under
   their original instead of leaving them loose in the stream. */
export type SentMessage = { conv: string; id: string; text: string; at: string; quote?: { name: string; text: string } | null; parent?: string | null };
export type Convo = { id: string; name: string; initials: string };

/** A line the reader posted for the community to answer, and the two kinds of answer it collects. */
export type Feedback = { id: string; author: string; initials: string; text: string; at: string };
export type Story = { id: string; author: string; initials: string; body: string; note: string; at: string };

/** One reason the reader was awarded points, kept so the points screen can show real history. */
export type PointEntry = { id: string; label: 'word' | 'practice' | 'game' | 'lesson' | 'assessment'; n: number; at: string };

/** Something the reader reported. There is no server, so it waits in this browser for the panel's queue. */
export type Report = { id: string; kind: 'post' | 'comment' | 'message' | 'profile'; target: string; name: string; at: string };

export type Order = { id: string; term: string; total: string; amount: number; at: string; status: 'review' | 'paid' | 'canceled' };

export type State = {
  /** The staff role this account holds, set on the account itself. The admin gate reads this flag, not a list of
      email addresses: a name in a list is not a permission, and an address is not an identity. */
  role?: '' | 'owner' | 'admin' | 'editor' | 'moderator';
  profile: { name: string; firstName: string; familyName: string; username: string; email: string; phone: string; bio: string; birthDate: string; gender: 'female' | 'male' | ''; country: string; governorate: string; avatar: string; leaderboard: boolean };
  /** How the reader's name appears on the leaderboards: their own name, a pseudonym they choose, or a neutral
      word with no name at all. Nobody is forced onto a board under their real name, and whether they appear at
      all is the stats switch's business, not this one's. */
  boardName?: 'name' | 'alias' | 'anonymous';
  boardAlias?: string;
  account: Account | null;
  signedIn: boolean;
  verification: { status: VerificationStatus; requestedAt: string | null };
  memberVerification: Record<string, VerificationStatus>;
  points: number;
  streak: number;
  lastDay: string;
  wordsLearned: Word[];
  wordsSkipped: Word[];
  wordsSaved: Word[];
  /** Words the reader got wrong in review; «أتقنتها» takes one back out. */
  mistakes: Word[];
  lessonsDone: string[];
  questions: { id: string; text: string; at: string; solved: boolean }[];
  /** Lesson steps the reader actually finished, with the time each one happened. The path counter reads this and
      nothing else, so playing a game cannot move it. */
  stepLog: { id: string; kind: 'word' | 'lesson'; at: string }[];
  /** Library pieces opened, one row each, so the plan's daily library limit has something to count. */
  libraryOpens?: { id: string; at: string }[];
  posts: OwnPost[];
  liked: Record<string, boolean>;
  saved: Record<string, boolean>;
  comments: Record<string, number>;
  /** Every comment the reader wrote, with the handles it mentions, newest first. */
  commentLog: Comment[];
  /** The one comment pinned under each of the reader's own posts: post key -> comment id. */
  pinnedComment: Record<string, string>;
  sent: SentMessage[];
  convos: Convo[];
  readConvs: Record<string, boolean>;
  notifRead: string[];
  quiet: boolean;
  reminder: string;
  plan: Plan;
  /** Set when the reader asked for deletion: the account signs out and the store is emptied after 14 days. */
  deletedAt: string | null;
  /** Best score and play count per game, written when a round finishes. */
  gameBest: Record<string, number>;
  gamePlays: Record<string, number>;
  planTerm: string | null;
  planSince: string | null;
  /* The code a parent sets to step out of the kids mode. Local to this browser, like the rest of the state. */
  parentCode: string | null;
  giftAt: string | null;
  giftMonths: number;
  orders: Order[];
  joined: string[];
  clubs: string[];
  answers: Record<string, string>;
  recentSearches: string[];
  /** Where the rules were read and accepted, keyed by area, with the time of acceptance. A member who has
      accepted writes without being asked again. */
  rulesAccepted?: Record<string, string>;
  /** Every moderation action with the reason it was taken for, newest first. No action is silent. */
  modLog?: { story: string; action: string; reason: string; at: string; author?: string; excerpt?: string }[];
  /** How a post reads to everyone else: a spoiler or sensitive content, set per post and independently of
      locking or removing it. A flagged post keeps its place in the feed with its line hidden until read. */
  storyFlags?: Record<string, ('spoiler' | 'sensitive')[]>;
  /** The paths the reader opened, newest first, so the search screen offers a way back before a single letter
      is typed. Only paths the search index knows are recorded. */
  recentOpens?: { to: string; at: string }[];
  /** How far into each library piece the reader got, and when they were last in it. */
  reading: Record<string, { pct: number; at: string }>;
  stories: Story[];
  /** Story rings the reader has opened, by ring key, so seen and unseen stay apart after a reload. */
  storySeen?: string[];
  feedback: Record<string, { good: Feedback[]; fix: Feedback[] }>;
  claps: Record<string, boolean>;
  /** The display mode the account keeps; `auto` follows the device. */
  themeChoice: ThemeChoice;
  /** True while the heavy test dataset is loaded from the admin panel. The records themselves are generated in
      memory, so this flag is the only thing kept on the device. */
  stress: boolean;
  /** Every award the reader earned in this browser, newest first. */
  pointLog: PointEntry[];
  /** What the reader reported, newest first. The panel's moderation queue reads this. */
  reports: Report[];
  /** Objects the reader hid for themselves, by key. Nothing is deleted. */
  hidden: Record<string, boolean>;
  /** Authors the reader muted or blocked on this device. */
  muted: string[];
  blocked: string[];
};

const EMPTY: State = {
  role: '',
  profile: { name: '', firstName: '', familyName: '', username: '', email: '', phone: '', bio: '', birthDate: '', gender: '', country: '', governorate: '', avatar: '', leaderboard: false },
  account: null,
  signedIn: false,
  verification: { status: 'unverified', requestedAt: null },
  memberVerification: {},
  points: 0,
  streak: 0,
  lastDay: '',
  wordsLearned: [],
  wordsSkipped: [],
  wordsSaved: [],
  mistakes: [],
  lessonsDone: [],
  questions: [],
  stepLog: [],
  libraryOpens: [],
  posts: [],
  liked: {},
  saved: {},
  comments: {},
  commentLog: [],
  pinnedComment: {},
  sent: [],
  convos: [],
  readConvs: {},
  notifRead: [],
  quiet: true,
  reminder: '20:00',
  plan: 'free',
  deletedAt: null,
  gameBest: {},
  gamePlays: {},
  planTerm: null,
  planSince: null,
  parentCode: null,
  giftAt: null,
  giftMonths: 0,
  orders: [],
  joined: [],
  clubs: [],
  answers: {},
  recentSearches: [],
  rulesAccepted: {},
  modLog: [],
  recentOpens: [],
  reading: {},
  stories: [],
  storySeen: [],
  feedback: {},
  claps: {},
  /* The brand identity is black and gold, so a new visitor starts there and stays until they pick
     another mode in settings. `auto` is still offered as a choice; it is no longer the default. */
  themeChoice: 'dark',
  stress: false,
  pointLog: [],
  reports: [],
  hidden: {},
  muted: [],
  blocked: [],
};

/* A local calendar day, so a streak follows the reader's own midnight and not UTC's. */
export function dayKey(d = new Date()): string {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

/* A value in the key that cannot be read is the one case where the reader could lose everything without being
   told. The unreadable text is copied aside first, under its own key, so nothing is thrown away, and the app says
   what happened instead of quietly starting empty. At most three copies are kept. */
const KEEP = KEY + '.unreadable.';
let keptAt: string | null = null;
/** true when this load migrated an older stored value into the current shape */
let upgraded = false;

function keepUnreadable(raw: string): void {
  if (keptAt !== null) return;
  try {
    const stamp = String(Date.now());
    writeLocal(KEEP + stamp, raw, false);
    keptAt = stamp;
    const keys = Object.keys(localStorage)
      .filter((k) => k.startsWith(KEEP))
      .sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - 3))) localStorage.removeItem(k);
  } catch {
    /* no room to keep a copy: the reader is still told, which is the part that matters */
    keptAt = 'lost';
  }
}

/** True when the value read at start-up was an older shape and has been brought forward. */
export function upgradedOnLoad(): boolean {
  return upgraded;
}

/** The key the unreadable copy was kept under, for the screen that offers it back. */
export function unreadableKey(): string | null {
  return keptAt === null || keptAt === 'lost' ? null : KEEP + keptAt;
}

/** The shape this build writes. A value from an older build is migrated field by field on read, never dropped. */
export const STORAGE_VERSION = 3;

/* Ceilings on the lists that grow with use. They are high enough that a person never meets one in normal use and
   low enough that the stored value cannot creep towards the browser's quota. The live state keeps everything for
   the session; the ceiling applies to what is kept between sessions. */
const CEILING: Partial<Record<keyof State, number>> = {
  posts: 1000,
  sent: 2000,
  commentLog: 500,
  pointLog: 200,
  reports: 200,
  libraryOpens: 200,
  storySeen: 400,
  wordsLearned: 5000,
  wordsSaved: 5000,
  wordsSkipped: 5000,
  mistakes: 2000,
  lessonsDone: 500,
  orders: 100,
};

/* The four lists that hold a word the reader met, in the order a screen reads them. */
const WORD_LISTS = ['wordsLearned', 'wordsSaved', 'wordsSkipped', 'mistakes'] as const;

function bounded(state: State): State {
  let out = state;
  for (const [key, limit] of Object.entries(CEILING) as [keyof State, number][]) {
    const list = state[key];
    if (!Array.isArray(list) || list.length <= limit) continue;
    if (out === state) out = { ...state };
    /* the newest entries are the ones a reader would look for, so the old end is what goes */
    (out as unknown as Record<string, unknown>)[key] = list.slice(0, limit);
  }
  return out;
}

/* Every field is checked against the shape this build expects. A field of the wrong type falls back to its default
   instead of leaking into the screens; a field this build does not know is kept as it came, so a downgrade or a
   newer build's data is not thrown away. */
function normalise(stored: Record<string, unknown>): { state: State; migrated: boolean } {
  const state: State = { ...EMPTY, profile: { ...EMPTY.profile } };
  const bag = state as unknown as Record<string, unknown>;
  const shape = EMPTY as unknown as Record<string, unknown>;
  let migrated = false;
  for (const [key, value] of Object.entries(stored)) {
    if (key === 'version') continue;
    if (!(key in shape)) {
      bag[key] = value;
      continue;
    }
    const want = shape[key];
    if (Array.isArray(want)) {
      if (Array.isArray(value)) bag[key] = value;
      else migrated = true;
      continue;
    }
    if (want === null) {
      bag[key] = value;
      continue;
    }
    if (typeof want === 'object') {
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) bag[key] = { ...(want as object), ...(value as object) };
      else migrated = true;
      continue;
    }
    if (typeof value === typeof want) bag[key] = value;
    else migrated = true;
  }
  /* Words kept before identities existed take the derived one here, so the same word carries one identity in every
     list it appears in and the reader's progress does not split when the store moves to version 3. Nothing is
     dropped: a literal repeat of one word inside one list is that same word twice, and it collapses to one row. */
  for (const key of WORD_LISTS) {
    const list = (state as unknown as Record<string, unknown>)[key];
    if (!Array.isArray(list) || list.length === 0) continue;
    const seen = new Set<string>();
    const next: Word[] = [];
    for (const item of list as Word[]) {
      if (!item || typeof item.word !== 'string') {
        next.push(item);
        continue;
      }
      const id = wordId(item);
      if (seen.has(id)) {
        migrated = true;
        continue;
      }
      seen.add(id);
      if (item.id === id) next.push(item);
      else {
        next.push({ ...item, id });
        migrated = true;
      }
    }
    (state as unknown as Record<string, unknown>)[key] = next;
  }

  /* A message whose conversation no longer exists belongs to nothing: it is dropped once here rather than drawn
     inside whatever thread is open. */
  {
    const ids = new Set(state.convos.map((c) => c.id));
    if (state.sent.some((m) => !ids.has(m.conv))) {
      state.sent = state.sent.filter((m) => ids.has(m.conv));
      migrated = true;
    }
  }
  return { state, migrated };
}

import { SAVE_FAIL_EVENT, wipeLuxaStorage, writeLocal } from './lib/storage';

function read(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      keepUnreadable(raw);
      return EMPTY;
    }
    const stored = parsed as Record<string, unknown>;
    const { state, migrated } = normalise(stored);
    /* a deletion requested 14 days ago has run its course: the store is emptied on this load */
    if (state.deletedAt && Date.now() - new Date(state.deletedAt).getTime() >= 14 * 24 * 60 * 60 * 1000) {
      /* the fourteen days are over: the store and every other key this app wrote go together */
      wipeLuxaStorage();
      return EMPTY;
    }
    const legacyTheme = localStorage.getItem('luxa-theme');
    const storedTheme = typeof stored.themeChoice === 'string' ? stored.themeChoice : null;
    state.themeChoice = isThemeChoice(storedTheme)
      ? storedTheme
      : isThemeChoice(legacyTheme)
        ? legacyTheme
        : EMPTY.themeChoice;
    /* An older value, or one missing a field, is written back in the current shape on the first save, so the next
       load reads the current version directly. */
    if (migrated || stored.version !== STORAGE_VERSION) upgraded = true;
    return state;
  } catch {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) keepUnreadable(raw);
    } catch {
      /* nothing to keep */
    }
    return EMPTY;
  }
}

/** A one-time code for the local demo step: 10 characters from an unambiguous alphabet, so the code is
    something a person could copy from a message, not a six-digit PIN. */
export function makeCode(): string {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = new Uint8Array(10);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => A[b % A.length]).join('');
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export type Store = {
  s: State;
  /** true when the browser refused to keep the last change */
  saveError: boolean;
  /** the activity whose daily limit the plan has reached, if one has */
  limitNotice: '' | 'reviews' | 'games' | 'library';
  dismissLimit: () => void;
  /** offers the refused write again */
  retrySave: () => void;
  /** true when the stored data could not be read on this load and a copy was kept aside */
  recovered: boolean;
  /** hides the line about the unreadable copy */
  dismissRecovered: () => void;
  /** Marks today as an active day: the streak grows once a day and starts again after a gap. */
  touch: () => void;
  /** Records points; false when a daily limit stopped the activity, so the screen can leave it unplayed. */
  addPoints: (n: number, label?: PointEntry['label']) => boolean;
  /** Marks a story ring as opened. */
  markStorySeen: (key: string) => void;
  /** Counts a library piece against the day's limit; false when the plan has no room left today. */
  openLibraryItem: (id: string) => boolean;
  /** Sends an object to the panel's moderation queue. */
  report: (kind: Report['kind'], target: string, name: string) => void;
  /** Hides an object for the reader only; the same call brings it back. */
  toggleHide: (key: string) => void;
  toggleMute: (handle: string) => void;
  toggleBlock: (handle: string) => void;
  /** Rewrites or removes one of the reader's own comments. */
  editComment: (id: string, body: string) => void;
  deleteComment: (id: string) => void;
  learnWord: (w: Word) => void;
  skipWord: (w: Word) => void;
  toggleSavedWord: (w: Word) => void;
  missWord: (w: Word) => void;
  masterWord: (word: string) => void;
  completeLesson: (id: string) => void;
  askQuestion: (text: string) => void;
  publish: (body: string) => void;
  editPost: (id: string, body: string) => void;
  deletePost: (id: string) => void;
  toggleLike: (key: string) => void;
  toggleSave: (key: string) => void;
  addComment: (key: string, body?: string, mentions?: string[], reply?: { id: string; name: string } | null) => void;
  /** Pinning a comment replaces whatever was pinned on that post; passing null unpins. */
  pinComment: (key: string, commentId: string | null) => void;
  send: (conv: string, text: string, quote?: { name: string; text: string } | null, parent?: string | null) => void;
  addConvo: (name: string, initials?: string) => Convo;
  deleteConvo: (id: string) => void;
  readConv: (conv: string) => void;
  readNotifs: (ids: string[]) => void;
  setQuiet: (on: boolean) => void;
  setReminder: (slot: string) => void;
  choosePlan: (term: string, total: string, amount: number) => Order;
  setOrderStatus: (id: string, status: Order['status']) => void;
  cancelPlus: () => void;
  setPlan: (plan: Plan) => void;
  setParentCode: (code: string | null) => void;
  birthdayGift: (activate: boolean) => void;
  toggleJoin: (community: string) => void;
  toggleClub: (club: string) => void;
  setAnswer: (key: string, value: string) => void;
  rememberSearch: (q: string) => void;
  acceptRules: (area: string) => void;
  logModeration: (entry: { story: string; action: string; reason: string; author?: string; excerpt?: string }) => void;
  rememberOpen: (to: string) => void;
  forgetSearches: () => void;
  markReading: (id: string, pct: number) => void;
  postStory: (body: string, author: string, initials: string) => Story;
  addFeedback: (story: string, kind: 'good' | 'fix', text: string, author: string, initials: string) => void;
  /** Classify one post for readers. Independent of the moderator's other marks on the same post. */
  setBoardName: (mode: 'name' | 'alias' | 'anonymous') => void;
  setBoardAlias: (alias: string) => void;
  toggleStoryFlag: (story: string, flag: 'spoiler' | 'sensitive') => void;
  toggleClap: (story: string) => void;
  setProfile: (patch: Partial<State['profile']>) => void;
  registerAccount: (contact: string, kind: 'email' | 'phone', password: string, extra: { username: string; gender: 'female' | 'male'; firstName: string; familyName: string; birthDate: string; country: string; governorate: string; guardianConsent: boolean }) => Promise<void>;
  confirmContact: (code: string) => boolean;
  newCode: () => void;
  finishProfile: (profile: Partial<State['profile']>) => void;
  signIn: (contact: string, password: string) => Promise<boolean>;
  /** Sets a new password for the one account this browser holds; false when the address is not the account's. */
  changePassword: (contact: string, password: string) => Promise<'ok' | 'noaccount' | 'save'>;
  signOut: () => void;
  requestVerification: () => void;
  setThemeChoice: (choice: ThemeChoice) => void;
  /** Loads the heavy test dataset, or clears it and puts the sample content back. */
  setStress: (on: boolean) => void;
  resetAll: () => void;
  /** Records a finished round: the score is kept when it beats the last best. */
  recordGame: (id: string, score: number) => void;
  /** Requests deletion: records the date and signs out, and the data stays for the 14-day restore window. */
  requestDelete: () => void;
  /** Takes the request back: the account is signed in again with everything it held. */
  restoreAccount: () => void;
  /** Loads the demo account: the rich sample the reader can open from /login. */
  loadDemo: () => void;
  /** Clears the learning record alone: words, lessons, mistakes, streak and reading positions. */
  clearLearning: () => void;
  /** Clears what the reader wrote in public: posts, comments, messages and the counts that go with them. */
  clearSocial: () => void;
  clearPosts: () => void;
  clearMessages: () => void;
  /** Clears the search history the reader built up on this device. */
  clearSearches: () => void;
};

/* Every write the kids plan refuses, in one list. The screens hide these controls as well, but this list is the
   backstop: a surface nobody remembered cannot slip a write through while the plan is on. Learning progress,
   notification settings and the account itself are not here - the plan keeps them. */
const KIDS_REFUSED = [
  'publish',
  'editPost',
  'deletePost',
  'toggleLike',
  'toggleSave',
  'addComment',
  'editComment',
  'deleteComment',
  'pinComment',
  'send',
  'addConvo',
  'toggleJoin',
  'toggleClub',
  'setAnswer',
  'postStory',
  'addFeedback',
  'toggleClap',
  'report',
  'toggleHide',
  'toggleMute',
  'toggleBlock',
  'choosePlan',
  'setOrderStatus',
  'cancelPlus',
  'birthdayGift',
] as const;

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>(read);

  /* A refused write is the one failure this build can really have: the session keeps working, but nothing new is
     kept on the device. The flag puts that on screen, with the same write offered again. */
  const [saveError, setSaveError] = useState(false);
  /* A setting kept by its own hook can be refused too, and it says so through this event, so one line reports every
     refused write instead of the reader learning about it only when the store itself fails. */
  useEffect(() => {
    const onFail = () => setSaveError(true);
    window.addEventListener(SAVE_FAIL_EVENT, onFail);
    return () => window.removeEventListener(SAVE_FAIL_EVENT, onFail);
  }, []);
  const [limitNotice, setLimitNotice] = useState<'' | 'reviews' | 'games' | 'library'>('');
  /* `read` above has already run by the time this line is evaluated, so the flag it set is the one shown. */
  const [recovered, setRecovered] = useState(() => keptAt !== null);
  /* The actions are built once, so the limit guard reads the state through a ref rather than closing over it. */
  const sRef = useRef(s);
  sRef.current = s;

  /* Keeping the state is the one write this build makes, and it used to run on every keystroke of every field:
     a full serialise of the whole state, hundreds of times a minute while a reader types. It now runs once per
     burst, and once more when the page is hidden so nothing is lost on a reload or a closed tab. */
  const persist = useCallback((next: State): boolean => {
    if (writeLocal(KEY, JSON.stringify({ ...bounded(next), version: STORAGE_VERSION }), false)) {
      setSaveError(false);
      return true;
    }
    {
      /* A full quota is the real failure here. Before telling the reader their work was not kept, the oldest
         history is dropped once and the write tried again: the account, the profile and the learning progress
         are worth more than a long list of past comments. */
      const trimmed: State = {
        ...next,
        commentLog: (next.commentLog ?? []).slice(0, 40),
        pointLog: (next.pointLog ?? []).slice(0, 20),
        reports: (next.reports ?? []).slice(0, 20),
        sent: (next.sent ?? []).slice(-100),
        libraryOpens: (next.libraryOpens ?? []).slice(0, 40),
        storySeen: (next.storySeen ?? []).slice(0, 60),
        recentSearches: (next.recentSearches ?? []).slice(0, 6),
        recentOpens: (next.recentOpens ?? []).slice(0, 8),
      };
      if (writeLocal(KEY, JSON.stringify({ ...bounded(trimmed), version: STORAGE_VERSION }), false)) {
        setSaveError(false);
        return true;
      }
      setSaveError(true);
      return false;
    }
  }, []);

  const pending = useRef<State | null>(null);
  const timer = useRef(0);
  const flush = useCallback(() => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = 0;
    }
    if (pending.current) {
      persist(pending.current);
      pending.current = null;
    }
  }, [persist]);

  /* A change made in another tab is read back here, so two windows on the same account agree instead of drifting
     apart until one of them is reloaded. The state that comes from the other tab is not written back. */
  const fromOtherTab = useRef(false);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY || e.newValue === null) return;
      fromOtherTab.current = true;
      setS(read());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (fromOtherTab.current) {
      fromOtherTab.current = false;
      return;
    }
    pending.current = s;
    if (timer.current) return;
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      if (pending.current) {
        persist(pending.current);
        pending.current = null;
      }
    }, 220);
  }, [s, persist]);

  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);

  /* A store that arrived in an older shape is written back once, in the current one, on this first load: the
     identities the migration gave the words then live on the device and not only in this session. */
  useEffect(() => {
    if (upgradedOnLoad()) persist(sRef.current);
  }, [persist]);

  const patch = useCallback((fn: (prev: State) => State) => setS(fn), []);

  const touch = useCallback(
    () =>
      patch((prev) => {
        const today = dayKey();
        if (prev.lastDay === today) return prev;
        return { ...prev, lastDay: today, streak: prev.lastDay === yesterdayKey() ? prev.streak + 1 : 1 };
      }),
    [patch],
  );

  /* The actions never read the state they are handed a copy of, so they are built once and keep the same
     identity. That matters: a screen that calls one inside an effect would otherwise loop, because every state
     change would hand it a new function. */
  const actions = useMemo<Omit<Store, 's' | 'saveError' | 'retrySave' | 'registerAccount' | 'confirmContact' | 'newCode' | 'finishProfile' | 'signIn' | 'signOut' | 'requestVerification' | 'limitNotice' | 'dismissLimit' | 'recovered' | 'dismissRecovered' | 'changePassword'>>(() => {
    /* The daily limits the owner set in the admin panel, applied where the activity is recorded: a review or a
       game that would go past the number for this plan is not counted, and the bar says why. The free row and the
       paid rows come from the same two places the admin editor writes and the subscription page reads. */
    const limitFor = (p: State, key: 'reviews' | 'games' | 'library'): number | null => {
      const row = kidsMode(p) ? 'kids' : p.plan === 'plus' ? (p.planTerm === 'perMonth' ? 'm1' : p.planTerm === 'perTwoMonths' ? 'm2' : 'y1') : null;
      const v = row ? readLimits()[row][key] : FREE_LIMITS[key];
      return typeof v === 'number' ? v : null;
    };
    const usedTodayFor = (p: State, key: 'reviews' | 'games' | 'library'): number => {
      if (key === 'library') {
        const today = new Date().toISOString().slice(0, 10);
        return (p.libraryOpens ?? []).filter((e) => e.at.slice(0, 10) === today).length;
      }
      return usedToday(p.pointLog, key === 'games' ? 'game' : 'practice');
    };
    const blockedByLimit = (p: State, key: 'reviews' | 'games' | 'library'): boolean => {
      const limit = limitFor(p, key);
      return limit !== null && usedTodayFor(p, key) >= limit;
    };

    const addPoints = (n: number, label?: PointEntry['label']) => {
      /* A finished game pays what the screen promised. The plan's game row stays a number the admin sets, but it
         no longer eats the reward after the work is done: a round that records a score and pays nothing is a
         broken promise. Reviews keep their daily gate, which is shown before the work starts. */
      if (label === 'practice' && blockedByLimit(sRef.current, 'reviews')) {
        setLimitNotice('reviews');
        return false;
      }
      patch((p) => ({
        ...p,
        points: Math.max(0, p.points + n),
        pointLog: label
          ? [{ id: uid('pt'), label, n, at: new Date().toISOString() }, ...(p.pointLog ?? [])].slice(0, 50)
          : p.pointLog ?? [],
      }));
      return true;
    };

    /* Opening a library piece is what the plan's daily library number counts; past it the piece does not open and
       the bar says why. */
    const openLibraryItem = (id: string): boolean => {
      if (blockedByLimit(sRef.current, 'library')) {
        setLimitNotice('library');
        return false;
      }
      patch((p) => ({ ...p, libraryOpens: [{ id, at: new Date().toISOString() }, ...(p.libraryOpens ?? [])].slice(0, 200) }));
      return true;
    };

    const markStorySeen = (key: string) =>
      patch((p) => ({ ...p, storySeen: [key, ...(p.storySeen ?? []).filter((k) => k !== key)].slice(0, 200) }));

    return {
      touch,
      openLibraryItem,
      markStorySeen,
      addPoints,
      report: (kind, target, name) =>
        patch((p) => ({
          ...p,
          reports: [{ id: uid('rep'), kind, target, name, at: new Date().toISOString() }, ...(p.reports ?? [])].slice(0, 200),
        })),
      toggleHide: (key) => patch((p) => ({ ...p, hidden: { ...p.hidden, [key]: !p.hidden[key] } })),
      toggleMute: (handle) =>
        patch((p) => ({
          ...p,
          muted: p.muted.includes(handle) ? p.muted.filter((h) => h !== handle) : [...p.muted, handle],
        })),
      toggleBlock: (handle) =>
        patch((p) => ({
          ...p,
          blocked: p.blocked.includes(handle) ? p.blocked.filter((h) => h !== handle) : [...p.blocked, handle],
        })),
      editComment: (id, body) =>
        patch((p) => ({ ...p, commentLog: p.commentLog.map((c) => (c.id === id ? { ...c, body } : c)) })),
      deleteComment: (id) => patch((p) => ({ ...p, commentLog: p.commentLog.filter((c) => c.id !== id) })),
      learnWord: (w) =>
        patch((p) =>
          p.wordsLearned.some((x) => x.word === w.word)
            ? p
            : {
                ...p,
                wordsLearned: [{ ...w, id: wordId(w) }, ...p.wordsLearned],
                wordsSkipped: p.wordsSkipped.filter((x) => x.word !== w.word),
                stepLog: [{ id: uid('step'), kind: 'word' as const, at: new Date().toISOString() }, ...(p.stepLog ?? [])].slice(0, 400),
              },
        ),
      skipWord: (w) =>
        patch((p) =>
          p.wordsSkipped.some((x) => x.word === w.word)
            ? p
            : { ...p, wordsSkipped: [{ ...w, id: wordId(w) }, ...p.wordsSkipped], wordsLearned: p.wordsLearned.filter((x) => x.word !== w.word) },
        ),
      toggleSavedWord: (w) =>
        patch((p) => ({
          ...p,
          wordsSaved: p.wordsSaved.some((x) => x.word === w.word)
            ? p.wordsSaved.filter((x) => x.word !== w.word)
            : [{ ...w, id: wordId(w) }, ...p.wordsSaved],
        })),
      missWord: (w) =>
        patch((p) =>
          p.mistakes.some((x) => x.word === w.word)
            ? p
            : { ...p, mistakes: [{ ...w, id: wordId(w), at: new Date().toISOString() }, ...p.mistakes] },
        ),
      masterWord: (word) => patch((p) => ({ ...p, mistakes: p.mistakes.filter((x) => x.word !== word) })),
      completeLesson: (id) =>
        patch((p) =>
          p.lessonsDone.includes(id)
            ? p
            : {
                ...p,
                lessonsDone: [id, ...p.lessonsDone],
                stepLog: [{ id: uid('step'), kind: 'lesson' as const, at: new Date().toISOString() }, ...(p.stepLog ?? [])].slice(0, 400),
              },
        ),
      publish: (body) =>
        patch((p) => ({
          ...p,
          posts: [{ id: uid('post'), body, at: new Date().toISOString(), likes: 0, comments: 0, liked: false, saved: false }, ...p.posts],
        })),
      /* the reader's own posts are the only ones the feed can rewrite or remove */
      editPost: (id, body) =>
        patch((p) => ({ ...p, posts: p.posts.map((x) => (x.id === id ? { ...x, body } : x)) })),
      deletePost: (id) => patch((p) => ({ ...p, posts: p.posts.filter((x) => x.id !== id) })),
      toggleLike: (key) => patch((p) => ({ ...p, liked: { ...p.liked, [key]: !p.liked[key] } })),
      toggleSave: (key) => patch((p) => ({ ...p, saved: { ...p.saved, [key]: !p.saved[key] } })),
      addComment: (key, body, mentions = [], reply = null) =>
        patch((p) => ({
          ...p,
          comments: { ...p.comments, [key]: (p.comments[key] ?? 0) + 1 },
          commentLog: body
            ? [
                {
                  id: uid('comment'),
                  key,
                  body,
                  mentions,
                  at: new Date().toISOString(),
                  ...(reply ? { replyTo: reply.id, replyToName: reply.name } : {}),
                },
                ...(p.commentLog ?? []),
              ]
            : (p.commentLog ?? []),
        })),
      pinComment: (key, commentId) =>
        patch((p) => {
          const next = { ...(p.pinnedComment ?? {}) };
          if (commentId) next[key] = commentId;
          else delete next[key];
          return { ...p, pinnedComment: next };
        }),
      send: (conv, text, quote = null, parent = null) =>
        patch((p) => ({ ...p, sent: [...p.sent, { conv, id: uid('msg'), text, at: new Date().toISOString(), quote, parent }] })),
      addConvo: (name, initials) => {
        const convo: Convo = { id: uid('convo'), name, initials: initials ?? (name.trim().slice(0, 2) || '؟') };
        patch((p) => ({ ...p, convos: [convo, ...p.convos] }));
        return convo;
      },
      /* A question the reader publishes is kept with the account, so it is still there after a reload. */
      askQuestion: (text) =>
        patch((p) => ({
          ...p,
          questions: [{ id: uid('q'), text, at: new Date().toISOString(), solved: false }, ...p.questions],
        })),
      /* A conversation the reader deletes takes its messages with it: the list row and the thread both read the
         store, so nothing is left behind in `sent`. */
      deleteConvo: (id) =>
        patch((p) => ({
          ...p,
          convos: p.convos.filter((c) => c.id !== id),
          sent: p.sent.filter((m) => m.conv !== id),
          readConvs: Object.fromEntries(Object.entries(p.readConvs).filter(([k]) => k !== id)),
        })),
      readConv: (conv) =>
        patch((p) => (p.readConvs[conv] ? p : { ...p, readConvs: { ...p.readConvs, [conv]: true } })),
      readNotifs: (ids) => patch((p) => ({ ...p, notifRead: Array.from(new Set([...p.notifRead, ...ids])) })),
      setQuiet: (on) => patch((p) => ({ ...p, quiet: on })),
      setReminder: (slot) => patch((p) => ({ ...p, reminder: slot })),
      /* A transfer is a request until it is reviewed, so the order starts as review and the plan only turns on
         when that review says paid. Nothing here pretends the money arrived. */
      choosePlan: (term, total, amount) => {
        const order: Order = {
          id: `LX-${new Date().getFullYear() % 100}${`${new Date().getMonth() + 1}`.padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`,
          term,
          total,
          amount,
          at: new Date().toISOString(),
          status: 'review',
        };
        patch((p) => ({ ...p, orders: [order, ...p.orders] }));
        return order;
      },
      setOrderStatus: (id, status) =>
        patch((p) => ({
          ...p,
          orders: p.orders.map((o) => (o.id === id ? { ...o, status } : o)),
          ...(status === 'paid' ? { plan: 'plus' as Plan, planTerm: p.orders.find((o) => o.id === id)?.term ?? null, planSince: new Date().toISOString() } : {}),
        })),
      cancelPlus: () => patch((p) => ({ ...p, plan: 'free', planTerm: null, planSince: null })),
      /* A preview switch, not a purchase: it moves the local plan so the kids mode can be looked at, and the
         screen that offers it says so in one line. */
      setPlan: (plan) =>
        patch((p) => ({
          ...p,
          plan,
          planTerm: plan === 'free' ? null : (p.planTerm ?? 'perMonth'),
          planSince: plan === 'free' ? null : (p.planSince ?? new Date().toISOString()),
        })),
      setParentCode: (code) => patch((p) => ({ ...p, parentCode: code })),
      /* The birthday gift is one month of the subscription, recorded with the day it was given, so a reload or a
         second visit cannot take it twice. A locked (under-18) account keeps the month on the account without the
         gift switching its plan on. */
      birthdayGift: (activate) =>
        patch((p) => {
          const day = dayKey();
          if (p.giftAt === day) return p;
          const next = { ...p, giftAt: day, giftMonths: p.giftMonths + 1 };
          if (!activate) return next;
          if (p.plan === 'plus' && p.planSince) {
            const since = new Date(p.planSince);
            since.setMonth(since.getMonth() - 1);
            return { ...next, planSince: since.toISOString() };
          }
          return { ...next, plan: 'plus' as Plan, planTerm: 'perMonth', planSince: new Date().toISOString() };
        }),
      recordGame: (id, score) =>
        patch((p) => ({
          ...p,
          gameBest: { ...p.gameBest, [id]: Math.max(p.gameBest[id] ?? 0, score) },
          gamePlays: { ...p.gamePlays, [id]: (p.gamePlays[id] ?? 0) + 1 },
        })),
      /* Deleting the account takes the billing profile at once: a name, an address and a tax number belong to
         the person, and they are not part of what the fourteen-day restore window keeps. */
      requestDelete: () => {
        try {
          localStorage.removeItem('luxa-billing-ia');
        } catch {
          /* storage unavailable */
        }
        patch((p) => ({ ...p, deletedAt: new Date().toISOString(), signedIn: false }));
      },
      restoreAccount: () => patch((p) => ({ ...p, deletedAt: null, signedIn: true })),
      loadDemo: () =>
        patch((p) => ({
          ...p,
          ...DEMO_ACCOUNT,
          lastDay: dayKey(),
        })),
      toggleJoin: (community) =>
        patch((p) => ({
          ...p,
          joined: p.joined.includes(community) ? p.joined.filter((c) => c !== community) : [community, ...p.joined],
        })),
      toggleClub: (club) =>
        patch((p) => ({ ...p, clubs: p.clubs.includes(club) ? p.clubs.filter((c) => c !== club) : [club, ...p.clubs] })),
      setAnswer: (key, val) => patch((p) => ({ ...p, answers: { ...p.answers, [key]: val } })),
      rememberSearch: (q) =>
        patch((p) => {
          const term = q.trim();
          if (!term) return p;
          return { ...p, recentSearches: [term, ...p.recentSearches.filter((x) => x !== term)].slice(0, 6) };
        }),
      forgetSearches: () => patch((p) => ({ ...p, recentSearches: [] })),
      logModeration: (entry) =>
        patch((p) => ({
          ...p,
          modLog: [{ ...entry, at: new Date().toISOString() }, ...(p.modLog ?? [])].slice(0, 40),
        })),
      acceptRules: (area) =>
        patch((p) => ({
          ...p,
          rulesAccepted: { ...(p.rulesAccepted ?? {}), [area]: new Date().toISOString() },
        })),
      rememberOpen: (to) =>
        patch((p) => {
          const rest = (p.recentOpens ?? []).filter((r) => r.to !== to);
          return { ...p, recentOpens: [{ to, at: new Date().toISOString() }, ...rest].slice(0, 8) };
        }),
      markReading: (id, pct) =>
        patch((p) => ({
          ...p,
          reading: { ...p.reading, [id]: { pct: Math.max(p.reading[id]?.pct ?? 0, pct), at: new Date().toISOString() } },
        })),
      postStory: (body, author, initials) => {
        const story: Story = { id: uid('story'), author, initials, body, note: '', at: new Date().toISOString() };
        patch((p) => ({ ...p, stories: [story, ...p.stories] }));
        return story;
      },
      addFeedback: (story, kind, text, author, initials) =>
        patch((p) => {
          const entry: Feedback = { id: uid('fb'), author, initials, text, at: new Date().toISOString() };
          const current = p.feedback[story] ?? { good: [], fix: [] };
          return { ...p, feedback: { ...p.feedback, [story]: { ...current, [kind]: [entry, ...current[kind]] } } };
        }),
      setBoardName: (mode) => patch((p) => ({ ...p, boardName: mode })),
      setBoardAlias: (alias) => patch((p) => ({ ...p, boardAlias: alias })),
      toggleStoryFlag: (story, flag) =>
        patch((p) => {
          const all = p.storyFlags ?? {};
          const mine = all[story] ?? [];
          const next = mine.includes(flag) ? mine.filter((f) => f !== flag) : [...mine, flag];
          return { ...p, storyFlags: { ...all, [story]: next } };
        }),
      toggleClap: (story) => patch((p) => ({ ...p, claps: { ...p.claps, [story]: !p.claps[story] } })),
      setProfile: (fields) => patch((p) => ({ ...p, profile: { ...p.profile, ...fields } })),
      setThemeChoice: (choice) => patch((p) => ({ ...p, themeChoice: choice })),
      setStress: (on) => {
        if (!on) forgetStressData();
        patch((p) => ({ ...p, stress: on }));
      },
      /* Deleting the account's data has to take the keys that sit outside the store with it, or the reset is
         partial: the language, the theme and the notification switches all live under their own keys. */
      clearLearning: () =>
        patch((p) => ({ ...p, wordsLearned: [], wordsSkipped: [], wordsSaved: [], mistakes: [], lessonsDone: [], reading: {}, streak: 0 })),
      clearSearches: () => patch((p) => ({ ...p, recentSearches: [] })),
      clearSocial: () =>
        patch((p) => ({ ...p, posts: [], commentLog: [], sent: [], convos: [], comments: {}, liked: {}, pinnedComment: {}, claps: {} })),
      /* قرار ٨ ديسمبر: الرسائل والمنشورات فعلان منفصلان — من يمسح منشوراته لا يمسح رسائله الخاصة. */
      clearPosts: () =>
        patch((p) => ({ ...p, posts: [], commentLog: [], comments: {}, liked: {}, pinnedComment: {}, claps: {} })),
      clearMessages: () => patch((p) => ({ ...p, sent: [], convos: [] })),
      resetAll: () => {
        /* Full deletion takes every key this app wrote, not a hand-kept list of three: the billing profile, the
           language, the appearance, the admin drafts and the plan limits all live under their own `luxa-` keys,
           and a name and a tax number left behind are still the reader's data. */
        wipeLuxaStorage();
        setS(EMPTY);
      },
    };
  }, [patch, touch]);

  const registerAccount = useCallback(async (contact: string, kind: 'email' | 'phone', password: string, extra: { username: string; gender: 'female' | 'male'; firstName: string; familyName: string; birthDate: string; country: string; governorate: string; guardianConsent: boolean }) => {
    if (s.account) throw new Error('exists');
    const credential = await makeCredential(password);
    const code = makeCode();
    const value = normalizeContact(contact, kind);
    patch((p) => ({ ...p, signedIn: false,
      account: { contact: value, kind, ...credential, code, expiresAt: Date.now() + 600000, contactConfirmed: false, profileComplete: false, guardianConsentAt: extra.guardianConsent ? new Date().toISOString() : null, createdAt: new Date().toISOString() },
      profile: { ...p.profile, username: extra.username, gender: extra.gender, firstName: extra.firstName, familyName: extra.familyName, name: `${extra.firstName} ${extra.familyName}`.trim(), birthDate: extra.birthDate, country: extra.country, governorate: extra.governorate, [kind === 'email' ? 'email' : 'phone']: value },
    }));
  }, [s.account, patch]);
  const confirmContact = useCallback((code: string) => {
    const typed = code.trim().toUpperCase();
    if (!s.account || !typed || s.account.code !== typed || Date.now() > s.account.expiresAt) return false;
    /* بعد تأكيد الرمز يصبح الحساب داخلًا: لا يُطلب منه كلمة المرور التي كتبها قبل ثوانٍ. */
    patch((p) => p.account ? ({ ...p, signedIn: true, account: { ...p.account, contactConfirmed: true, code: '', expiresAt: 0 } }) : p);
    return true;
  }, [s.account, patch]);
  const newCode = useCallback(() => {
    const code = makeCode();
    patch((p) => p.account && !p.account.contactConfirmed ? ({ ...p, account: { ...p.account, code, expiresAt: Date.now() + 600000 } }) : p);
  }, [patch]);
  const finishProfile = useCallback((profile: Partial<State['profile']>) => patch((p) =>
    p.account?.contactConfirmed ? ({ ...p, signedIn: true, profile: { ...p.profile, ...profile }, account: { ...p.account, profileComplete: true } }) : p), [patch]);
  const signIn = useCallback(async (contact: string, password: string) => {
    if (!s.account || normalizeContact(contact, s.account.kind) !== s.account.contact) return false;
    if (!await checkCredential(password, s.account.salt, s.account.hash)) return false;
    patch((p) => ({ ...p, signedIn: true })); return true;
  }, [s.account, patch]);
  const changePassword = useCallback(async (contact: string, password: string): Promise<'ok' | 'noaccount' | 'save'> => {
    if (!s.account || normalizeContact(contact, s.account.kind) !== s.account.contact) return 'noaccount';
    const credential = await makeCredential(password);
    const current = sRef.current;
    if (!current.account) return 'noaccount';
    const next: State = { ...current, account: { ...current.account, ...credential } };
    /* The new hash reaches the device before this resolves, and the stored copy is read back to prove it. A screen
       that moved on with the password still only in memory would leave the old one on the device and lock the
       reader out of an account they had just changed. */
    if (!persist(next)) return 'save';
    setS(next);
    try {
      const raw = localStorage.getItem(KEY);
      return raw && (JSON.parse(raw) as State).account?.hash === credential.hash ? 'ok' : 'save';
    } catch {
      return 'save';
    }
  }, [s.account, persist]);
  const signOut = useCallback(() => patch((p) => ({ ...p, signedIn: false })), [patch]);
  const requestVerification = useCallback(() => patch((p) => p.verification.status !== 'unverified' ? p : ({ ...p, verification: { status: 'pending', requestedAt: new Date().toISOString() } })), [patch]);
  const retrySave = useCallback(() => {
    persist(s);
  }, [persist, s]);
  const value = useMemo<Store>(() => {
    const base: Store = { s, saveError, retrySave, limitNotice, dismissLimit: () => setLimitNotice(''), recovered, dismissRecovered: () => setRecovered(false), ...actions, registerAccount, confirmContact, newCode, finishProfile, signIn, changePassword, signOut, requestVerification };
    if (!kidsMode(s)) return base;
    /* On the kids plan the refused writes are replaced by a no-op, so a control that slipped through changes
       nothing at all instead of half-working. */
    const shut: Record<string, unknown> = { ...base };
    for (const name of KIDS_REFUSED) shut[name] = () => undefined;
    return shut as unknown as Store;
  }, [s, saveError, limitNotice, retrySave, recovered, actions, registerAccount, confirmContact, newCode, finishProfile, signIn, changePassword, signOut, requestVerification]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore outside StoreProvider');
  return value;
}

/** The points a screen shows for a finished piece of work, in one place so every screen agrees. */
export const REWARD = { word: 10, practice: 5, game: 20, dailyGame: 50, lesson: 15, assessment: 25 };
