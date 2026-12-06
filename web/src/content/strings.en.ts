import * as ar from './strings';

/* The English dictionary. Same keys as the Arabic file, checked by the Dict type below, so a missing or
   renamed string fails the type check instead of showing up as Arabic text inside an English screen. */
type DeepWiden<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends readonly unknown[]
        ? { readonly [K in keyof T]: DeepWiden<T[K]> }
        : { -readonly [K in keyof T]: DeepWiden<T[K]> };

export type Dict = DeepWiden<typeof ar>;

export const en: Dict = {
  app: {
    name: 'LUXA',
    tagline: 'LEARN · CONNECT · GROW',
    search: 'Search people, games or topics...',
    account: 'Your account',
    notifications: 'Notifications',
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
      { label: 'Lessons', to: '/learn' },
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
    storyClose: 'Close',
    word: {
      kicker: 'Word of the day · from the linking words lesson',
      play: 'Hear the word',
      stop: 'Stop',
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
      now: 'Just now',
      you: 'You',
    },
    filters: {
      note: 'Sorted by newest',
      all: 'All',
      following: 'Following',
      nearby: 'Near you',
    },
    postsLabel: 'Words in this post',
    postActions: { like: 'likes', comment: 'comments', writeComment: 'Write a comment…' },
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
      notice: 'This is a UI preview only. No server is connected, so signing in does nothing.',
      errEmail: 'Enter a valid email address.',
      errPassword: 'Enter your password.',
    },
    register: {
      title: 'Create account',
      sub: 'One minute and we start your first lesson.',
      username: 'Username',
      usernamePlaceholder: 'mostafa_eg',
      available: 'Available',
      email: 'Email',
      password: 'Password',
      strengthLabel: 'Password strength:',
      strengthValue: 'Medium',
      strengthHint: 'At least 12 characters, and not a common word or a well-known name.',
      submit: 'Create account',
      haveAccount: 'Already have an account?',
      signIn: 'Sign in',
      consentLead: 'I agree to the',
      termsLabel: 'Terms of Use',
      privacyLabel: 'and the Privacy Policy',
      consentAria: 'Agree to the Terms of Use and the Privacy Policy',
    },
    verify: {
      title: 'Confirm your email',
      sub: 'We sent a confirmation link to your inbox. Open it and we can finish setting up, and check your spam folder if it has not arrived.',
      resend: 'Send the link again',
      resendIn: 'You can send it again in',
      resendUnit: 'seconds',
      resendReady: 'You can ask for a new link now.',
      sent: 'We sent a new link.',
      back: 'Back to sign in',
    },
    confirm: {
      title: 'Your email is confirmed',
      sub: 'Finish your details and we can start.',
      emailLabel: 'Email confirmed',
      submit: 'Finish your details',
      back: 'Back to sign in',
    },
    reset: {
      title: 'Reset your password',
      sub: 'Enter your email and we will send you a link to change your password. The link is good for one hour.',
      email: 'Email',
      emailPlaceholder: 'name@example.com',
      submit: 'Send the link',
      sent: 'If that address is registered with us, the link will be in your inbox shortly.',
      errEmail: 'Enter a valid email address.',
      haveAccount: 'Have an account?',
      signIn: 'Sign in',
    },
    resetNew: {
      title: 'New password',
      sub: 'Choose a new password. It will be used everywhere.',
      password: 'New password',
      confirm: 'Type the password again',
      strengthLabel: 'Password strength:',
      strengthWeak: 'Weak',
      strengthMedium: 'Medium',
      strengthStrong: 'Strong',
      submit: 'Change password',
      errShort: 'Use at least 12 characters.',
      errMatch: 'The two passwords do not match.',
      back: 'Back to sign in',
    },


  },
  legal: {
    consent: {
      hint: 'Scroll to the end of the terms to enable the agreement button.',
      ready: "You've reached the end. You can agree now.",
      accept: 'I agree to the terms',
      acceptedOn: 'Your agreement was recorded on this device on',
    },
    terms: {
      title: 'Terms of Use',
      updated: 'Last updated: December 2026',
      intro:
        'Welcome to LUXA. These terms cover your use of the platform: the lessons, the community, the games and the messages. By using the platform you agree to them. Read them at your own pace, and write to us if anything needs explaining.',
      sections: [
        {
          title: 'What LUXA is',
          body: [
            'LUXA is a language learning platform that keeps lessons and community in one place. We keep developing it, and we may add or change features without harming your rights.',
            'Some features may be experimental or unavailable in your country; we will say so where that applies.',
          ],
        },
        {
          title: 'Your account',
          body: [
            'You need an account for most features. The name and email you register must be accurate, and one account per person.',
            'You are responsible for keeping your password safe and for everything done from your account. Tell us at once if you notice a sign-in you do not recognise.',
          ],
        },
        {
          title: 'Acceptable use',
          body: [
            'Do not use the platform to abuse, threaten or impersonate anyone, or to post unlawful, misleading or malicious content.',
            'Do not try to break the service, get around its technical limits, or collect other members’ data automatically without permission.',
          ],
        },
        {
          title: 'Community rules',
          body: [
            'LUXA is a place to learn together. Respect people who disagree with you, and stay away from hate speech, bullying and incitement.',
            'You can report content that breaks these rules, and we review reports and act on them. We may remove content or restrict an account when a violation repeats.',
          ],
        },
        {
          title: 'Content and ownership',
          body: [
            'Your content stays yours. By posting it you give us a non-exclusive licence to show and distribute it inside the platform as members see it.',
            'The platform design, lessons, materials and marks belong to LUXA or its licensors, and may not be copied or resold.',
          ],
        },
        {
          title: 'Lessons and materials',
          body: [
            'Learning materials are for personal use. They may not be republished, sold, or used to train another product without written permission.',
            'We work to keep the material accurate, but learning is your own work and we do not promise a particular exam result or level.',
          ],
        },
        {
          title: 'Subscriptions and payments',
          body: [
            'The details, price and length of any subscription appear before you buy, and nothing is charged without your explicit agreement.',
            'Payments are not enabled in this version of the platform. Any price or paid feature shown is a preview of the interface only.',
          ],
        },
        {
          title: 'Ending your account',
          body: [
            'You can delete your account at any time from your profile settings. Deletion stops your access and removes your own content.',
            'We may suspend an account that breaks these terms, telling you why where we can.',
          ],
        },
        {
          title: 'Changes to these terms',
          body: [
            'We may update these terms as the service or the rules change. The update is published here with its date, and we will tell you inside the platform if the change is significant.',
            'Continuing to use the platform after an update means you accept the version in force.',
          ],
        },
        {
          title: 'Contact',
          body: ['For any question about these terms write to support@luxa.example and we will reply as soon as we can.'],
        },
      ],
    },
  },

  landing: {
    nav: { login: 'Sign in', signIn: 'Sign in', start: 'Start for free' },
    hero: {
      eyebrow: 'Community · Games · Learning',
      titleA: 'Learn with people,',
      titleB: 'and play to get ahead.',
      body: 'LUXA is a social learning company: friends, posts, games and challenges in one experience that is actually fun.',
      cta: 'Start for free',
      haveAccount: 'Already have an account?',
      signIn: 'Sign in',
      proof: 'Learn, share and compete with your circle',
      orbit: 'LEARN · PLAY · CONNECT',
      cards: [
        { title: 'Community', sub: 'Friends and ideas' },
        { title: 'Challenges', sub: 'Play and improve' },
        { title: 'Daily learning', sub: 'One step a day' },
      ],
    },
    section: {
      eyebrow: 'Everything in one place',
      title: 'Not just a learning site',
      sub: 'A small social space, and always something new to find.',
      cards: [
        { title: 'A real community', body: 'Post your ideas, follow your friends and share what you achieve.' },
        { title: 'Learning games', body: 'Solo and group challenges that make learning fun.' },
        { title: 'Progress at your pace', body: 'Lessons, skills and levels that follow how you are doing.' },
      ],
    },
    band: { eyebrow: 'Ready to start?', title: 'Your place is waiting at LUXA.', cta: 'Join for free', arrow: '\u2192' },
    footer: { rights: '© LUXA 2026', terms: 'Terms', privacy: 'Privacy', pricing: 'Pricing', contact: 'Contact' },
  },

};
