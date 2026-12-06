import * as ar from './strings';

/* The English dictionary. Same keys as the Arabic file, checked by the Dict type below, so a missing or
   renamed string fails the type check instead of showing up as Arabic text inside an English screen. */
type DeepWiden<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends readonly (infer U)[]
        ? readonly DeepWiden<U>[]
        : { -readonly [K in keyof T]: DeepWiden<T[K]> };

export type Dict = DeepWiden<typeof ar>;

export const en: Dict = {
  app: {
    name: 'LUXA',
    tagline: 'LEARN · CONNECT · GROW',
    search: 'Search people, games or topics...',
    account: 'Your account',
    notifications: 'Notifications',
    avatarInitial: 'M',
  },
  nav: {
    groups: [
      {
        title: 'Start learning',
        items: [
          { label: 'Home', to: '/' },
          { label: 'Lessons', to: '/learn' },
          { label: 'Practice', to: '/learn/train' },
          { label: 'Points', to: '/points' },
        ],
      },
      {
        title: 'Connect and explore',
        items: [
          { label: 'Community', to: '/communities' },
          { label: 'Games', to: '/games' },
          { label: 'Messages', to: '/messages' },
        ],
      },
      {
        title: 'Your space',
        items: [
          { label: 'Profile', to: '/profile' },
          { label: 'Notifications', to: '/notifications' },
        ],
      },
    ],
    tabs: [
      { label: 'Home', to: '/' },
      { label: 'Learn', to: '/learn' },
      { label: 'Community', to: '/communities' },
      { label: 'Games', to: '/games' },
      { label: 'Messages', to: '/messages' },
    ],
    aria: 'Navigation',
    more: 'More',
    plus: { title: 'LUXA Plus', sub: 'Extra features for members' },
  },
  side: {
    learningKicker: 'YOUR NEXT LEARNING STEP',
    learningTitle: 'Your learning path',
    learningText: 'You are on day 12 of 90. Today takes 15 minutes on screen and off, and 18 words are due for review.',
    learningCta: 'Open your path',
    discover: 'Discover LUXA',
    discoverRows: [
      { title: 'Games', sub: 'Learn by competing', to: '/games' },
      { title: 'Communities', sub: 'Interests that gather you', to: '/communities' },
      { title: 'Lessons', sub: 'Your learning path', to: '/learn' },
    ],
    note: 'Learn at your own pace, enjoy the process, and stay close to your community.',
  },
  home: {
    title: 'Home',
    eyebrow: 'SOCIAL FIRST · LEARNING EVERYWHERE',
    stories: [
      { label: 'Salma · reading', flag: '' },
      { label: 'Yousef · word', flag: '' },
      { label: 'Karim · review', flag: '' },
      { label: 'Mariam · workshop', flag: 'Following' },
    ],
    storyMine: 'Your story',
    word: {
      kicker: 'Word of the day · from the linking words lesson',
      play: 'Hear the word',
      term: 'gather',
      ipa: '/ˈɡæð.ər/',
      gloss: 'to bring scattered things together in one place',
      foot: 'Word type · see an example',
      cta: 'Open the lesson',
    },
    composer: {
      placeholder: 'Share something new... write in Arabic or English',
      publish: 'Post',
      image: 'Photo',
      video: 'Video',
      poll: 'Poll',
      disabledHint: 'Not available yet',
    },
    filters: {
      note: 'Sorted by newest',
      all: 'All',
      following: 'Following',
      nearby: 'Near you',
    },
    postsLabel: 'Words in this post',
    postActions: { like: 'likes', comment: 'comments' },
    copyLink: 'Copy link to post',
    sortLabel: 'Sort posts',
    posts: [
      {
        initials: 'SA',
        name: 'Salma Abdelrahman',
        handle: '@salma.r',
        meta: '2 hours ago · Reading community',
        body: 'My first week of the reading challenge is done ✦ I read a full article without opening the translator once.',
        bodyStrong: 'The difference is learning a word from its context, not on its own.',
        chips: [
          { en: 'context', ar: 'the setting around a word' },
          { en: 'habit', ar: 'a repeated action' },
        ],
        like: 24,
        comments: 6,
        share: 'Share',
        save: 'Save',
        menu: 'Options',
      },
      {
        initials: 'YK',
        name: 'Yousef Kamel',
        handle: '@yousef.k',
        meta: '4 hours ago',
        body: 'Which English word trips you up most when you say it out loud?',
        poll: [
          { label: 'though', pct: 44 },
          { label: 'through', pct: 33 },
          { label: 'thorough', pct: 23 },
        ],
        votes: '124 votes · 2 days left',
        like: 18,
        comments: 9,
        menu: 'Options',
      },
    ],
  },
  mockupBoard: {
    title: 'Screen board',
    sub: '86 approved screens, each on its own route.',
    all: 'All screens',
  },
  pending: {
    title: 'In progress',
    body: 'This screen is not built yet. Its approved images:',
    back: 'All screens',
  },
  prefs: {
    toLight: 'Switch to the light theme',
    toDark: 'Switch to the dark theme',
    toEnglish: 'Switch to English',
    toArabic: 'Switch to Arabic',
  },
  auth: {
    quote: 'One small step a day, and a year from now you find yourself somewhere else.',
    quoteSource: 'LUXA community · from the monthly reading meetup',
    login: {
      title: 'Sign in',
      sub: 'Pick up where you left off — your lessons and communities are waiting.',
      email: 'Email',
      emailPlaceholder: 'name@example.com',
      password: 'Password',
      passwordPlaceholder: '••••••••••••',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      remember: 'Remember me',
      forgot: 'Forgot your password?',
      submit: 'Sign in',
      or: 'or',
      google: 'Continue with Google',
      noAccount: 'No account yet?',
      create: 'Create one',
      termsPrefix: 'By continuing you agree to the',
      termsLink: 'Terms of Use',
      privacyLink: 'and the Privacy Policy',
      notice: 'This is a UI preview only. No server is connected, so signing in does nothing.',
      errEmail: 'Enter a valid email address.',
      errPassword: 'Enter your password.',
    },
  },
};
