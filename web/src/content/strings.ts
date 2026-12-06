/* Every word the interface shows lives here, in Modern Standard Arabic (فصحى).
   The mockups were drawn in Egyptian colloquial; the meaning and length are kept, the register is not.
   Screen files import from this file so copy can be revised in one place. */

export const app = {
  name: 'LUXA',
  tagline: 'LEARN · CONNECT · GROW',
  search: 'ابحث عن أشخاص أو ألعاب أو مواضيع...',
  account: 'حسابك',
  avatarInitial: 'م',
  notifications: 'الإشعارات',
} as const;

export const nav = {
  groups: [
    {
      title: 'ابدأ وتعلّم',
      items: [
        { label: 'الرئيسية', to: '/' },
        { label: 'الدروس', to: '/learn' },
        { label: 'التدريب', to: '/learn/train' },
        { label: 'النقاط', to: '/points' },
      ],
    },
    {
      title: 'تواصل واكتشف',
      items: [
        { label: 'المجتمع', to: '/communities' },
        { label: 'الألعاب', to: '/games' },
        { label: 'الرسائل', to: '/messages' },
      ],
    },
    {
      title: 'مساحتك',
      items: [
        { label: 'الملف الشخصي', to: '/profile' },
        { label: 'الإشعارات', to: '/notifications' },
      ],
    },
  ],
  tabs: [
    { label: 'الرئيسية', to: '/' },
    { label: 'تعلّم', to: '/learn' },
    { label: 'المجتمع', to: '/communities' },
    { label: 'الألعاب', to: '/games' },
    { label: 'الرسائل', to: '/messages' },
  ],
  aria: 'التنقّل',
  more: 'المزيد',
  plus: { title: 'LUXA Plus', sub: 'مميزات إضافية للمشتركين' },
} as const;

export const side = {
  learningKicker: 'YOUR NEXT LEARNING STEP',
  learningTitle: 'مسارك التعليمي',
  learningText: 'أنت في اليوم 12 من 90. درس اليوم 15 دقيقة على الشاشة والعمل، ولديك 18 كلمة مستحقة للمراجعة.',
  learningCta: 'افتح مسارك',
  discover: 'اكتشف LUXA',
  discoverRows: [
    { title: 'الألعاب', sub: 'تعلّم بالمنافسة', to: '/games' },
    { title: 'المجتمعات', sub: 'اهتمامات تجمعكم', to: '/communities' },
    { title: 'الدروس', sub: 'مسارك التعليمي', to: '/learn' },
  ],
  note: 'تعلّم وفق وتيرتك، واستمتع بالتعلّم، وابقَ على تواصل مع مجتمعك.',
} as const;

export const home = {
  title: 'الرئيسية',
  eyebrow: 'SOCIAL FIRST · LEARNING EVERYWHERE',
  stories: [
    { label: 'سلوى · قراءة', flag: '' },
    { label: 'يوسف · كلمة', flag: '' },
    { label: 'كريم · مراجعة', flag: '' },
    { label: 'مريم · ورشة', flag: 'متابع' },
  ],
  storyMine: 'قصتك',
  word: {
    kicker: 'كلمة اليوم · من درس أدوات الربط',
    play: 'اسمع الكلمة',
    term: 'gather',
    ipa: '/ˈɡæð.ər/',
    gloss: 'يجمع · يلمّ الأشياء المتفرقة في مكان واحد',
    foot: 'اسم الكلمة · اعرض المثال',
    cta: 'افتح الدرس',
  },
  composer: {
    placeholder: 'شارك شيئًا جديدًا... اكتب بالعربية أو الإنجليزية',
    publish: 'نشر',
    image: 'صورة',
    video: 'فيديو',
    poll: 'استطلاع',
    disabledHint: 'غير متاح بعد',
  },
  filters: {
    note: 'ترتيب حسب الأحدث',
    all: 'الكل',
    following: 'متابعة',
    nearby: 'قريب منك',
  },
  postsLabel: 'كلمات في المنشور',
  postActions: { like: 'إعجاب', comment: 'تعليق' },
  copyLink: 'نسخ رابط المنشور',
  sortLabel: 'ترتيب المنشورات',
  posts: [
    {
      initials: 'سن',
      name: 'سلوى عبد الرحمن',
      handle: '@salma.r',
      meta: 'قبل ساعتين · مجتمع القراءة',
      body: 'انتهى أسبوعي الأول في تحدّي القراءة ✦ قرأتُ مقالًا كاملًا دون أن أفتح الترجمة ولو مرة.',
      bodyStrong: 'الفرق أن تتعلّم الكلمة من سياقها لا وحدها.',
      chips: [
        { en: 'context', ar: 'السياق' },
        { en: 'habit', ar: 'عادة' },
      ],
      like: 24,
      comments: 6,
      share: 'مشاركة',
      save: 'حفظ',
      menu: 'خيارات',
    },
    {
      initials: 'يك',
      name: 'يوسف كامل',
      handle: '@yousef.k',
      meta: 'منذ 4 ساعات',
      body: 'أي كلمة إنجليزية تربكك أكثر في النطق؟',
      poll: [
        { label: 'though', pct: 44 },
        { label: 'through', pct: 33 },
        { label: 'thorough', pct: 23 },
      ],
      votes: '124 صوتًا · يتبقى يومان',
      like: 18,
      comments: 9,
      menu: 'خيارات',
    },
  ],
} as const;

export const mockupBoard = {
  title: 'لوحة الشاشات',
  sub: '٨٦ شاشة معتمدة، ولكل شاشة مسارها.',
  all: 'كل الشاشات',
} as const;

export const pending = {
  title: 'قيد البناء',
  body: 'لم تُبنَ هذه الشاشة بعد. الصور المعتمدة لها:',
  back: 'كل الشاشات',
} as const;

export const auth = {
  quote: 'كل يوم خطوة صغيرة، وبعد سنة تجد نفسك في مكان آخر.',
  quoteSource: 'مجتمع LUXA · من لقاء القراءة الشهري',
  login: {
    title: 'تسجيل الدخول',
    sub: 'أكمل من حيث توقفت — دروسك ومجتمعاتك في انتظارك.',
    email: 'البريد الإلكتروني',
    emailPlaceholder: 'name@example.com',
    password: 'كلمة المرور',
    passwordPlaceholder: '••••••••••••',
    showPassword: 'إظهار كلمة المرور',
    hidePassword: 'إخفاء كلمة المرور',
    remember: 'تذكّرني',
    forgot: 'نسيت كلمة المرور؟',
    submit: 'تسجيل الدخول',
    or: 'أو',
    google: 'المتابعة بحساب Google',
    noAccount: 'ليس لديك حساب؟',
    create: 'أنشئ حسابًا',
    termsPrefix: 'بالمتابعة أنت توافق على',
    termsLink: 'شروط الاستخدام',
    privacyLink: 'وسياسة الخصوصية',
    notice: 'هذه معاينة للواجهة فقط، ولا يوجد خادم متصل لتسجيل الدخول.',
    errEmail: 'أدخل بريدًا إلكترونيًا صحيحًا.',
    errPassword: 'أدخل كلمة المرور.',
  },
} as const;

export const prefs = {
  toLight: 'التبديل إلى الوضع الفاتح',
  toDark: 'التبديل إلى الوضع الغامق',
  toEnglish: 'التبديل إلى الإنجليزية',
  toArabic: 'التبديل إلى العربية',
} as const;
