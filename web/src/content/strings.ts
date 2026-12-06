/* Every word the interface shows lives here, in Modern Standard Arabic (فصحى).
   The mockups were drawn in Egyptian colloquial; the meaning and length are kept, the register is not.
   Screen files import from this file so copy can be revised in one place. */

export const app = {
  name: 'LUXA',
  tagline: 'LEARN · CONNECT · GROW',
  search: 'ابحث عن أشخاص أو ألعاب أو مواضيع...',
  account: 'حسابك',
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
    { label: 'الدروس', to: '/learn' },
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
    { label: 'سلوى · قراءة', name: 'سلوى', topic: 'قراءة', time: 'قبل ساعتين', flag: '' },
    { label: 'يوسف · كلمة', name: 'يوسف', topic: 'كلمة', time: 'قبل ٣ ساعات', flag: '' },
    { label: 'كريم · مراجعة', name: 'كريم', topic: 'مراجعة', time: 'قبل ٥ ساعات', flag: '' },
    { label: 'مريم · ورشة', name: 'مريم', topic: 'ورشة', time: 'أمس', flag: 'متابع' },
  ],
  storyMine: 'قصتك',
  storyClose: 'إغلاق',
  storyNow: 'الآن',
  storyReply: 'أرسل ردًا...',
  storySend: 'إرسال',
  storySent: 'تم إرسال ردك',
  storyReact: 'تفاعل',
  storyReactSent: 'أُرسل تفاعلك',
  storyMenu: 'خيارات الستوري',
  storyReport: 'إبلاغ',
  storyHide: 'إخفاء',
  storyMute: 'كتم الحساب',
  storyCopyLink: 'نسخ الرابط',
  storyReported: 'تم الإبلاغ',
  storyHidden: 'تم الإخفاء',
  storyMuted: 'تم كتم الحساب',
  storyLinkCopied: 'تم نسخ الرابط',
  word: {
    kicker: 'كلمة اليوم · من درس أدوات الربط',
    play: 'اسمع الكلمة',
    stop: 'إيقاف',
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
    now: 'الآن',
    you: 'أنت',
  },
  filters: {
    note: 'ترتيب حسب الأحدث',
    all: 'الكل',
    following: 'متابعة',
    nearby: 'قريب منك',
  },
  postsLabel: 'كلمات في المنشور',
  postActions: { like: 'إعجاب', comment: 'تعليق', writeComment: 'اكتب تعليقًا…' },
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
    notice: 'هذه معاينة للواجهة فقط، ولا يوجد خادم متصل لتسجيل الدخول.',
    errEmail: 'أدخل بريدًا إلكترونيًا صحيحًا.',
    errPassword: 'أدخل كلمة المرور.',
  },
  register: {
    title: 'حساب جديد',
    sub: 'دقيقة واحدة ونبدأ أول درس.',
    username: 'اسم المستخدم',
    usernamePlaceholder: 'mostafa_eg',
    available: 'متاح',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    strengthLabel: 'قوة كلمة المرور:',
    strengthValue: 'متوسطة',
    strengthHint: '12 حرفًا على الأقل، وليست كلمة شائعة أو اسمًا معروفًا.',
    submit: 'إنشاء الحساب',
    haveAccount: 'لديك حساب بالفعل؟',
    signIn: 'تسجيل الدخول',
    consentLead: 'أوافق على',
    termsLabel: 'شروط الاستخدام',
    privacyLabel: 'وسياسة الخصوصية',
    consentAria: 'الموافقة على شروط الاستخدام وسياسة الخصوصية',
  },
  verify: {
    title: 'أكّد بريدك الإلكتروني',
    sub: 'أرسلنا رابط تأكيد إلى بريدك. افتحه لنكمل التسجيل، وإن لم تجده فتحقّق من مجلد الرسائل غير المرغوب فيها.',
    resend: 'أرسل الرابط مرة أخرى',
    resendIn: 'يمكنك الإرسال مرة أخرى بعد',
    resendUnit: 'ثانية',
    resendReady: 'يمكنك طلب رابط جديد الآن.',
    sent: 'أرسلنا رابطًا جديدًا.',
    back: 'العودة إلى تسجيل الدخول',
  },
  confirm: {
    title: 'تم تأكيد بريدك',
    sub: 'أكمل بياناتك لنبدأ.',
    emailLabel: 'البريد مُؤكَّد',
    submit: 'أكمل بياناتك',
    back: 'العودة إلى تسجيل الدخول',
  },
  reset: {
    title: 'استعادة كلمة المرور',
    sub: 'اكتب بريدك الإلكتروني وسنرسل إليك رابطًا لتغيير كلمة المرور، صالحًا لمدة ساعة.',
    email: 'البريد الإلكتروني',
    emailPlaceholder: 'name@example.com',
    submit: 'أرسل الرابط',
    sent: 'إن كان هذا البريد مسجلًا عندنا فستجد الرابط في صندوقك بعد قليل.',
    errEmail: 'أدخل بريدًا إلكترونيًا صحيحًا.',
    haveAccount: 'لديك حساب؟',
    signIn: 'تسجيل الدخول',
  },
  resetNew: {
    title: 'كلمة المرور الجديدة',
    sub: 'اختر كلمة مرور جديدة، وستُستخدم في كل مكان.',
    password: 'كلمة المرور الجديدة',
    confirm: 'أعد كتابة كلمة المرور للتأكيد',
    strengthLabel: 'قوة كلمة المرور:',
    strengthWeak: 'ضعيفة',
    strengthMedium: 'متوسطة',
    strengthStrong: 'قوية',
    submit: 'تغيير كلمة المرور',
    errShort: 'اجعل كلمة المرور ١٢ حرفًا على الأقل.',
    errMatch: 'كلمتا المرور غير متطابقتين.',
    back: 'العودة إلى تسجيل الدخول',
  },


} as const;

export const prefs = {
  toLight: 'التبديل إلى الوضع الفاتح',
  toDark: 'التبديل إلى الوضع الغامق',
  toEnglish: 'التبديل إلى الإنجليزية',
  toArabic: 'التبديل إلى العربية',
} as const;

export const legal = {
  consent: {
    hint: 'مرّر إلى نهاية الشروط لتفعيل زر الموافقة.',
    ready: 'وصلت إلى نهاية الشروط، يمكنك الموافقة الآن.',
    accept: 'أوافق على الشروط',
    acceptedOn: 'سجّلنا موافقتك على هذا الجهاز في',
  },
  terms: {
    title: 'شروط الاستخدام',
    updated: 'آخر تحديث: ديسمبر ٢٠٢٦',
    intro:
      'مرحبًا بك في LUXA. هذه الشروط تنظم استخدامك للمنصة: الدروس، والمجتمع، والألعاب، والرسائل. باستخدامك المنصة فإنك توافق عليها. اقرأها بهدوء، ولو احتجت توضيحًا راسلنا.',
    sections: [
      {
        title: 'نطاق الخدمة',
        body: [
          'LUXA منصة لتعلّم اللغات تجمع الدروس والمجتمع في مكان واحد. نطوّر الخدمة باستمرار، وقد نضيف ميزات أو نعدّل أخرى بما لا يضر بحقوقك.',
          'بعض الميزات قد تكون تجريبية أو غير متاحة في بلدك، وسنوضّح ذلك عند ظهوره.',
        ],
      },
      {
        title: 'حسابك',
        body: [
          'تحتاج حسابًا لاستخدام معظم الميزات. الاسم والبريد الذي تسجّله يجب أن يكونا صحيحين، وحساب واحد لكل شخص.',
          'أنت مسؤول عن حماية كلمة المرور وعن كل نشاط يجري من حسابك. أخبرنا فورًا إذا لاحظت دخولًا لا تعرفه.',
        ],
      },
      {
        title: 'الاستخدام المقبول',
        body: [
          'لا تستخدم المنصة في الإساءة أو التهديد أو انتحال شخصية غيرك، ولا في نشر محتوى غير قانوني أو مضلّل أو برمجيات ضارة.',
          'لا تحاول تعطيل الخدمة أو تجاوز حدودها التقنية أو جمع بيانات المستخدمين بطرق آلية دون إذن.',
        ],
      },
      {
        title: 'قواعد المجتمع',
        body: [
          'المجتمع في LUXA مكان للتعلّم معًا. احترم من يختلف معك، وتجنّب خطاب الكراهية والتنمّر والتحريض.',
          'يمكنك الإبلاغ عن أي محتوى مخالف، ونراجع البلاغات ونعمل عليها. لنا الحق في إزالة المحتوى أو تقييد الحساب عند تكرار المخالفة.',
        ],
      },
      {
        title: 'المحتوى والملكية',
        body: [
          'يبقى محتواك ملكًا لك. بنشرك له تمنحنا ترخيصًا غير حصري لعرضه وتوزيعه داخل المنصة بالشكل الذي يظهر به للمستخدمين.',
          'تصميم المنصة ودروسها وموادها وشعاراتها ملك لـ LUXA أو لمن رخّص لها، ولا يجوز نسخها أو إعادة بيعها.',
        ],
      },
      {
        title: 'الدروس والمواد',
        body: [
          'المواد التعليمية للاستخدام الشخصي. لا يجوز إعادة نشرها أو بيعها أو استخدامها في تدريب منتج آخر دون إذن مكتوب.',
          'نبذل جهدًا في دقة المحتوى، لكن التعلّم مسؤوليتك، ولا نضمن نتيجة اختبار أو مستوى معينًا.',
        ],
      },
      {
        title: 'الاشتراكات والمدفوعات',
        body: [
          'تظهر تفاصيل أي اشتراك وسعره ومدته قبل الشراء، ولا يتم أي خصم دون موافقتك الصريحة.',
          'المدفوعات غير مفعّلة في هذه النسخة من المنصة، وكل ما يظهر من أسعار أو ميزات مدفوعة هو عرض للواجهة فقط.',
        ],
      },
      {
        title: 'إنهاء الحساب',
        body: [
          'يمكنك حذف حسابك في أي وقت من إعدادات الملف الشخصي. الحذف يوقف وصولك ويزيل محتواك الخاص.',
          'لنا الحق في إيقاف حساب يخالف هذه الشروط، مع إبلاغك بالسبب عند الإمكان.',
        ],
      },
      {
        title: 'تغييرات على الشروط',
        body: [
          'قد نحدّث هذه الشروط عند تغيّر الخدمة أو الأنظمة. سننشر التحديث هنا ونذكر تاريخه، وننبّهك داخل المنصة إذا كان التغيير جوهريًا.',
          'استمرارك في الاستخدام بعد التحديث يعني موافقتك على النسخة السارية.',
        ],
      },
      {
        title: 'التواصل',
        body: ['لأي سؤال عن هذه الشروط راسلنا على support@luxa.example، وسنرد في أقرب وقت.'],
      },
    ],
  },
} as const;

export const landing = {
  nav: { login: 'دخول', signIn: 'تسجيل الدخول', start: 'ابدأ رحلتك مجانًا' },
  hero: {
    eyebrow: 'مجتمع · ألعاب · تعلّم',
    titleA: 'تعلّم مع الناس،',
    titleB: 'والعب لتتقدّم.',
    body: 'LUXA شركة تعليمية اجتماعية تجمع الأصدقاء والمنشورات والألعاب والتحديات في تجربة واحدة ممتعة.',
    cta: 'ابدأ رحلتك مجانًا',
    haveAccount: 'لديك حساب؟',
    signIn: 'سجّل الدخول',
    proof: 'تعلّم، شارك، ونافس مجتمعك',
    orbit: 'LEARN · PLAY · CONNECT',
    cards: [
      { title: 'مجتمع', sub: 'أصدقاء وأفكار' },
      { title: 'تحديات', sub: 'العب وتقدّم' },
      { title: 'تعلّم يومي', sub: 'خطوة كل يوم' },
    ],
  },
  section: {
    eyebrow: 'كل شيء في مكان واحد',
    title: 'ليس مجرد موقع تعليم',
    sub: 'مساحة اجتماعية صغيرة، ودائمًا هناك جديد تكتشفه.',
    cards: [
      { title: 'مجتمع حقيقي', body: 'انشر أفكارك، وتابع أصدقاءك، وشارك إنجازاتك.' },
      { title: 'ألعاب تعلّم', body: 'تحديات فردية وجماعية تجعل التعلّم ممتعًا.' },
      { title: 'تقدّم على مزاجك', body: 'دروس ومهارات ومستويات تتابع تطوّرك.' },
    ],
  },
  band: { eyebrow: 'جاهز للبدء؟', title: 'مكانك ينتظرك في LUXA.', cta: 'انضم مجانًا', arrow: '\u2190' },
  footer: { rights: '© LUXA 2026', terms: 'الشروط', privacy: 'الخصوصية', pricing: 'الأسعار', contact: 'تواصل معنا' },
} as const;

/* 03 · 13 · 16 · 28 · 29 — the messages screens. The people and the messages are short samples: there is no
   server and nothing real is sent, the thread just shows how a conversation looks. */
export const messages = {
  eyebrow: 'MESSAGES',
  title: 'الرسائل',
  newMessage: 'محادثة جديدة',
  search: 'ابحث في المحادثات...',
  tabs: { all: 'الكل', unread: 'غير مقروءة', groups: 'مجموعات' },
  note: 'الرسائل الخاصة بين طرفين اثنين فقط.',
  conversations: [
    { initials: 'س', name: 'سلوى عبد الرحمن', preview: 'الرابط اللي بعته لك عن نادي الاستماع', time: '٢:٤٠ م', unread: 2, online: false, active: true },
    { initials: 'ي', name: 'يوسف كامل', preview: 'يكتب الآن...', time: '٢:٣٦ م', unread: 0, online: true, active: false },
    { initials: 'م', name: 'مجتمع القراءة اليومي', preview: 'مريم: نبدأ الساعة ٩ بالليل؟', time: '١:٥٨ م', unread: 5, online: false, active: false },
    { initials: 'ن', name: 'نورهان سعيد', preview: 'شكرًا على الملاحظة، عدّلت النطق', time: 'أمس', unread: 0, online: false, active: false },
    { initials: 'ك', name: 'كريم فؤاد', preview: 'أنا جاهز للتحدي بكرة', time: 'أمس', unread: 0, online: false, active: false },
    { initials: 'م', name: 'مريم الجندي', preview: 'المقال كان مفيدًا جدًا', time: 'الخميس', unread: 0, online: false, active: false },
  ],
  thread: {
    initials: 'س',
    name: 'سلوى عبد الرحمن',
    pinned: 'مفضّل عندي',
    back: 'رجوع',
    menu: 'خيارات المحادثة',
    today: 'اليوم',
    typing: 'يكتب الآن...',
    placeholder: 'اكتب رسالة...',
    send: 'إرسال',
    replyTo: 'رد على',
    closeReply: 'إلغاء الرد',
    admin: 'مشرف',
    reply: 'رد',
    react: 'تفاعل',
    menuProfile: 'عرض الملف الشخصي',
    menuReport: 'إبلاغ',
    menuMute: 'كتم الإشعارات',
    menuBlock: 'حظر المستخدم',
    menuDelete: 'حذف المحادثة',
    menuReported: 'تم الإبلاغ',
    menuMuted: 'تم كتم الإشعارات',
    menuUnmuted: 'تم إلغاء الكتم',
    menuBlocked: 'تم حظر المستخدم',
    menuUnblocked: 'تم إلغاء الحظر',
    menuDeleted: 'تم حذف المحادثة',
    badgeMuted: 'مكتوم',
    badgeBlocked: 'محظور',
    emoji: 'الإيموجي',
    you: 'أنت',
    youInitial: 'أ',
    now: 'الآن',
    messages: [
      {
        mine: false,
        name: 'سلوى عبد الرحمن',
        initials: 'س',
        text: 'إزاي بتفتكر الكلمات الجديدة بعد ما تخلص الدرس؟',
        time: '٢:٢٨ م',
        quote: null,
        replies: 0,
        admin: false,
        reactions: [],
      },
      {
        mine: true,
        name: 'أنت',
        initials: 'أ',
        text: 'أكتب جملة واحدة بكل كلمة، وبعدها أسمعها بصوتي. الفرق كبير.',
        time: '٢:٣١ م',
        quote: null,
        replies: 0,
        admin: false,
        reactions: [{ emoji: '❤', count: 3 }],
      },
      {
        mine: false,
        name: 'سلوى عبد الرحمن',
        initials: 'س',
        text: 'فكرة حلوة، هجربها من النهاردة.',
        time: '٢:٣٣ م',
        quote: null,
        replies: 0,
        admin: false,
        reactions: [],
      },
      {
        mine: false,
        name: 'سلوى عبد الرحمن',
        initials: 'س',
        text: 'وعندك رابط نادي الاستماع كمان، فيه ورشة نطق كل خميس.',
        time: '٢:٤٠ م',
        quote: null,
        replies: 2,
        admin: true,
        reactions: [],
      },
      {
        mine: true,
        name: 'أنت',
        initials: 'أ',
        text: 'شكلًا هشوفه وأرد عليك.',
        time: '٢:٤١ م',
        quote: { name: 'سلوى عبد الرحمن', text: 'وعندك رابط نادي الاستماع كمان، فيه ورشة نطق كل خميس.' },
        replies: 0,
        admin: false,
        reactions: [{ emoji: '👌', count: 1 }],
      },
    ],
  },
};
