import { blankData } from './blank';
import type { State } from '../store';

/* The demo account. A new account starts empty, so the rich material lives in one place and one action loads it:
   the reader chooses it on /login, and every screen then shows the full sample. It is local like the rest of this
   build, and the profile says so on screen. */
export const DEMO_ACCOUNT: Partial<State> = {
  signedIn: true,
  role: 'owner',
  account: {
    contact: 'demo@example.com',
    kind: 'email',
    salt: '',
    hash: '',
    code: '',
    expiresAt: 0,
    contactConfirmed: true,
    profileComplete: true,
    guardianConsentAt: null,
    createdAt: '2025-02-11T09:00:00.000Z',
  },
  profile: {
    name: 'مصطفى الجوهري',
    firstName: 'مصطفى',
    familyName: 'الجوهري',
    username: 'mostafa',
    email: 'demo@example.com',
    phone: '',
    bio: 'أتعلم الإنجليزية كل يوم وأشارك ما أتعلمه.',
    birthDate: '2003-07-01',
    gender: 'male',
    country: 'مصر',
    governorate: 'قنا',
    avatar: '',
    leaderboard: true,
  },
  points: 420,
  streak: 6,
  wordsLearned: [
    { word: 'gather', phonetic: '/ˈɡæð.ər/', ar: 'يجمع', en: 'to bring things together' },
    { word: 'unless', phonetic: '/ənˈles/', ar: 'إلا إذا', en: 'except if' },
    { word: 'although', phonetic: '/ɔːlˈðəʊ/', ar: 'رغم أن', en: 'even though' },
  ],
  posts: [
    {
      id: 'demo-p1',
      body: 'أنهيت اليوم ١٥ دقيقة استماع دون ترجمة. كانت كلمة appointment أسهل بكثير في جملة كاملة.',
      at: '2026-12-07T19:20:00.000Z',
      likes: 31,
      comments: 5,
      liked: false,
      saved: false,
    },
    {
      id: 'demo-p2',
      body: 'أول مقال كامل قرأته دون قاموس. الشيء الذي أحدث فرقًا فعليًا أن الكلمات كانت في سياق واضح.',
      at: '2026-12-06T18:05:00.000Z',
      likes: 18,
      comments: 9,
      liked: true,
      saved: false,
    },
  ],
  convos: [
    { id: 'demo-c1', name: 'سلوى عبد الرحمن', initials: 'س' },
    { id: 'demo-c2', name: 'يوسف كامل', initials: 'ي' },
    { id: 'demo-c3', name: 'مجتمع القراءة اليومي', initials: 'م' },
  ],
  joined: ['featured'],
  pointLog: [
    { id: 'demo-l1', label: 'lesson', n: 15, at: '2026-12-07T19:10:00.000Z' },
    { id: 'demo-l2', label: 'game', n: 20, at: '2026-12-07T20:05:00.000Z' },
  ],
};

/* Content-free pass: the demo account keeps its shape and loses every invented row. */
blankData(DEMO_ACCOUNT);
