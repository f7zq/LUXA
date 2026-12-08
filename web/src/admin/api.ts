/* One services layer for the admin panel. Every admin screen reads through these functions and nothing else, so
   the day a real backend exists only the bodies here change and the screens stay as they are.

   The rows below are the approved mockup's sample content, shaped the way a server would return them. Nothing
   here is saved: the panel is a front end, and it says so on every screen. */

export type Role = 'owner' | 'admin' | 'editor' | 'moderator';
export type PlanId = 'single' | 'twoMonth' | 'year' | 'kids' | 'none';
export type AccountState = 'active' | 'suspended' | 'blocked' | 'pending';

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  plan: PlanId;
  state: AccountState;
  joinedAt: string;
  lastSeenAt: string;
  lessonsDone: number;
};

export type Lesson = {
  id: string;
  title: string;
  unit: string;
  level: string;
  state: 'draft' | 'scheduled' | 'published' | 'archived';
  minutes: number;
  updatedAt: string;
};

export type Subscriber = {
  id: string;
  name: string;
  plan: PlanId;
  state: 'active' | 'trial' | 'late' | 'canceled' | 'ended';
  renewsAt: string;
  method: string;
};

export type Transaction = {
  id: string;
  user: string;
  /* The owner sets prices; until then a payment row carries no amount rather than a made-up one. */
  amount: number | null;
  method: string;
  state: 'paid' | 'pending' | 'refunded' | 'failed';
  at: string;
};

export type Coupon = { code: string; off: number; used: number; cap: number; expiresAt: string };

export type QueueItem = {
  id: string;
  kind: 'post' | 'comment';
  author: string;
  body: string;
  reason: string;
  reports: number;
  at: string;
};

export type Ticket = {
  id: string;
  user: string;
  subject: string;
  priority: 'low' | 'normal' | 'high';
  state: 'new' | 'open' | 'waiting' | 'closed';
  at: string;
};

export type Question = { id: string; text: string; level: string; options: number; used: number };
export type MediaFile = { id: string; name: string; kind: 'image' | 'audio' | 'video'; size: string };
export type Tag = { id: string; label: string; lessons: number };

export type AuditEntry = { id: string; actor: string; action: string; target: string; at: string };

export type DayPoint = { day: string; signups: number; revenue: number };

export type Stats = {
  signupsToday: number;
  activeSubs: number;
  /* null while no price is set, so the screen shows no revenue instead of an invented figure. */
  monthRevenue: number | null;
  completion: number;
  series: DayPoint[];
  needsAction: { key: 'reports' | 'tickets' | 'payments'; count: number }[];
  activity: { key: 'signup' | 'subscription' | 'post' | 'ticket'; who: string; at: string }[];
};

const USERS: AdminUser[] = [
  { id: 'u-1041', name: 'مصطفى الجوهري', email: 'mostafa@example.com', role: 'owner', plan: 'year', state: 'active', joinedAt: '2026-11-02', lastSeenAt: '2026-12-07', lessonsDone: 24 },
  { id: 'u-1042', name: 'سلوى عبد الرحمن', email: 'salwa@example.com', role: 'moderator', plan: 'twoMonth', state: 'active', joinedAt: '2026-11-09', lastSeenAt: '2026-12-06', lessonsDone: 18 },
  { id: 'u-1043', name: 'يوسف كامل', email: 'youssef@example.com', role: 'editor', plan: 'single', state: 'active', joinedAt: '2026-11-14', lastSeenAt: '2026-12-05', lessonsDone: 11 },
  { id: 'u-1044', name: 'مريم الجندي', email: 'mariam@example.com', role: 'admin', plan: 'year', state: 'active', joinedAt: '2026-10-21', lastSeenAt: '2026-12-07', lessonsDone: 32 },
  { id: 'u-1045', name: 'نورهان سعيد', email: 'nourhan@example.com', role: 'moderator', plan: 'kids', state: 'suspended', joinedAt: '2026-11-28', lastSeenAt: '2026-12-01', lessonsDone: 4 },
  { id: 'u-1046', name: 'كريم فؤاد', email: 'karim@example.com', role: 'moderator', plan: 'none', state: 'pending', joinedAt: '2026-12-04', lastSeenAt: '2026-12-04', lessonsDone: 0 },
];

const LESSONS: Lesson[] = [
  { id: 'l-01', title: 'التحيات والتعريف بالنفس', unit: 'الوحدة الأولى', level: 'A1', state: 'published', minutes: 12, updatedAt: '2026-12-03' },
  { id: 'l-02', title: 'الأرقام والأسعار', unit: 'الوحدة الأولى', level: 'A1', state: 'published', minutes: 15, updatedAt: '2026-12-04' },
  { id: 'l-03', title: 'في المقهى', unit: 'الوحدة الثانية', level: 'A2', state: 'scheduled', minutes: 14, updatedAt: '2026-12-06' },
  { id: 'l-04', title: 'السؤال عن الطريق', unit: 'الوحدة الثانية', level: 'A2', state: 'draft', minutes: 11, updatedAt: '2026-12-06' },
  { id: 'l-05', title: 'العمل والمهن', unit: 'الوحدة الثالثة', level: 'B1', state: 'archived', minutes: 18, updatedAt: '2026-11-19' },
];

const SUBSCRIBERS: Subscriber[] = [
  { id: 's-01', name: 'مصطفى الجوهري', plan: 'year', state: 'active', renewsAt: '2027-01-18', method: 'فودافون كاش' },
  { id: 's-02', name: 'مريم الجندي', plan: 'year', state: 'active', renewsAt: '2027-01-02', method: 'إنستاباي' },
  { id: 's-03', name: 'سلوى عبد الرحمن', plan: 'twoMonth', state: 'late', renewsAt: '2026-12-02', method: 'فودافون كاش' },
  { id: 's-04', name: 'نورهان سعيد', plan: 'kids', state: 'trial', renewsAt: '2026-12-11', method: 'فودافون كاش' },
  { id: 's-05', name: 'يوسف كامل', plan: 'single', state: 'ended', renewsAt: '2026-11-28', method: 'فودافون كاش' },
];

/* The paying members, read off the same seeded rows the admin panel shows, so a mark on a name can never
   disagree with the subscribers table. A trial, an ended plan and a cancelled one are not paying. */
export const PLUS_MEMBER_NAMES: string[] = SUBSCRIBERS.filter(
  (s) => s.plan !== 'none' && (s.state === 'active' || s.state === 'late'),
).map((s) => s.name);

const TRANSACTIONS: Transaction[] = [
  { id: 't-4821', user: 'محمد عادل', amount: null, method: 'فودافون كاش', state: 'paid', at: '2026-12-04' },
  { id: 't-4820', user: 'مريم الجندي', amount: null, method: 'إنستاباي', state: 'paid', at: '2026-12-03' },
  { id: 't-4819', user: 'سلوى عبد الرحمن', amount: null, method: 'إنستاباي', state: 'pending', at: '2026-12-03' },
  { id: 't-4818', user: 'أحمد سامي', amount: null, method: 'بطاقة', state: 'failed', at: '2026-12-02' },
  { id: 't-4817', user: 'يوسف الشريف', amount: null, method: 'فودافون كاش', state: 'refunded', at: '2026-12-01' },
];

const COUPONS: Coupon[] = [
  { code: 'KALIMIRA10', off: 10, used: 42, cap: 100, expiresAt: '2026-12-31' },
  { code: 'WELCOME', off: 25, used: 118, cap: 200, expiresAt: '2027-01-15' },
  { code: 'RAMADAN', off: 15, used: 200, cap: 200, expiresAt: '2026-04-10' },
];

const QUEUE: QueueItem[] = [
  { id: 'q-01', kind: 'post', author: 'كريم فؤاد', body: 'منشور في قسم الأسئلة يحتوي رابطًا خارجيًا.', reason: 'رابط خارجي', reports: 3, at: '2026-12-07' },
  { id: 'q-02', kind: 'comment', author: 'نورهان سعيد', body: 'تعليق مكرر على المنشور نفسه خمس مرات.', reason: 'تكرار', reports: 2, at: '2026-12-07' },
  { id: 'q-03', kind: 'post', author: 'يوسف كامل', body: 'منشور في قسم الترحيب بكلمة من الكلمات المحظورة.', reason: 'كلمة محظورة', reports: 1, at: '2026-12-06' },
];

const TICKETS: Ticket[] = [
  { id: 'k-301', user: 'سلوى عبد الرحمن', subject: 'لم يُفعَّل الاشتراك بعد التحويل', priority: 'high', state: 'new', at: '2026-12-07' },
  { id: 'k-300', user: 'يوسف كامل', subject: 'سؤال عن شهادة إتمام الوحدة', priority: 'normal', state: 'open', at: '2026-12-06' },
  { id: 'k-299', user: 'نورهان سعيد', subject: 'باقة الأطفال وموافقة ولي الأمر', priority: 'normal', state: 'waiting', at: '2026-12-05' },
  { id: 'k-298', user: 'أحمد سامي', subject: 'خطأ في نطق كلمة داخل الدرس', priority: 'low', state: 'closed', at: '2026-12-03' },
];

const AUDIT: AuditEntry[] = [
  { id: 'a-01', actor: 'مريم الجندي', action: 'تغيير دور', target: 'يوسف كامل · محرر', at: '2026-12-06 14:12' },
  { id: 'a-02', actor: 'مصطفى الجوهري', action: 'تعليق حساب', target: 'نورهان سعيد', at: '2026-12-05 09:40' },
  { id: 'a-03', actor: 'سلوى عبد الرحمن', action: 'حذف منشور', target: 'منشور في قسم الأسئلة', at: '2026-12-04 18:03' },
];

const QUESTIONS: Question[] = [
  { id: 'k-01', text: 'اختر الترجمة الصحيحة لكلمة gather', level: 'A2', options: 4, used: 12 },
  { id: 'k-02', text: 'أكمل الجملة: I ___ to the market yesterday', level: 'A1', options: 4, used: 9 },
  { id: 'k-03', text: 'ما معنى harvest في سياق الزراعة؟', level: 'B1', options: 3, used: 4 },
];

const MEDIA: MediaFile[] = [
  { id: 'm-01', name: 'lesson-intro.mp3', kind: 'audio', size: '1.2 MB' },
  { id: 'm-02', name: 'unit-one-cover.png', kind: 'image', size: '240 KB' },
  { id: 'm-03', name: 'numbers-clip.mp4', kind: 'video', size: '8.4 MB' },
];

const TAGS: Tag[] = [
  { id: 't-01', label: 'محادثة', lessons: 6 },
  { id: 't-02', label: 'مفردات', lessons: 9 },
  { id: 't-03', label: 'قواعد', lessons: 4 },
  { id: 't-04', label: 'استماع', lessons: 3 },
];

export type Section = { id: string; name: string; posts: number; state: 'open' | 'slow' | 'closed' };
export type Banned = { id: string; name: string; until: string; reason: string };

const SECTIONS: Section[] = [
  { id: 'c-01', name: 'الأسئلة', posts: 128, state: 'open' },
  { id: 'c-02', name: 'الترحيب', posts: 64, state: 'open' },
  { id: 'c-03', name: 'النقاش الحر', posts: 210, state: 'slow' },
  { id: 'c-04', name: 'أرشيف', posts: 90, state: 'closed' },
];

const BANNED: Banned[] = [{ id: 'b-01', name: 'كريم فؤاد', until: '2026-12-21', reason: 'روابط متكررة' }];

export type Post = { id: string; author: string; body: string; section: string; at: string };

const POSTS: Post[] = QUEUE.map((q, i) => ({
  id: 'p-' + q.id,
  author: q.author,
  body: q.body,
  section: SECTIONS[i % SECTIONS.length].name,
  at: q.at,
}));

export type HelpArticle = { id: string; title: string; state: 'published' | 'draft' };
export type CannedReply = { id: string; label: string; text: string };

const ARTICLES: HelpArticle[] = [
  { id: 'h-01', title: 'كيف أشترك في الباقة؟', state: 'published' },
  { id: 'h-02', title: 'لم يُفعَّل حسابي بعد التحويل', state: 'published' },
  { id: 'h-03', title: 'كيف أحذف حسابي وبياناتي؟', state: 'draft' },
];

const CANNED: CannedReply[] = [
  { id: 'r-01', label: 'بانتظار مراجعة التحويل', text: 'شكرًا لتواصلك. تحويلك قيد المراجعة، ويُفعَّل الاشتراك بعد التأكيد.' },
  { id: 'r-02', label: 'طلب معلومات إضافية', text: 'نحتاج رقم عملية التحويل أو صورة الإيصال لإتمام المراجعة.' },
  { id: 'r-03', label: 'إغلاق التذكرة', text: 'تم حل المشكلة، وسنغلق التذكرة. تواصل معنا في أي وقت.' },
];

const BLOCKED_WORDS = ['كلمة محظورة ١', 'كلمة محظورة ٢', 'كلمة محظورة ٣'];

/* Thirty days of sample movement, oldest first, so the range filter has something real to slice. */
const SERIES: DayPoint[] = Array.from({ length: 30 }, (_, i) => {
  const day = 8 + i;
  const signups = 4 + ((i * 7) % 9);
  return { day: `2026-12-${String(day).padStart(2, '0')}`, signups, revenue: signups * 450 };
});

const STATS: Stats = {
  signupsToday: SERIES[SERIES.length - 1].signups,
  activeSubs: SUBSCRIBERS.filter((s) => s.state === 'active').length,
  monthRevenue: TRANSACTIONS.every((t) => t.amount === null)
    ? null
    : TRANSACTIONS.filter((t) => t.state === 'paid').reduce((sum, t) => sum + (t.amount ?? 0), 0),
  completion: 62,
  series: SERIES,
  needsAction: [
    { key: 'reports', count: QUEUE.length },
    { key: 'tickets', count: TICKETS.filter((t) => t.state === 'new').length },
    { key: 'payments', count: TRANSACTIONS.filter((t) => t.state === 'failed').length },
  ],
  activity: [
    { key: 'signup', who: 'كريم فؤاد', at: '2026-12-07 09:12' },
    { key: 'subscription', who: 'مريم الجندي', at: '2026-12-06 20:41' },
    { key: 'post', who: 'سلوى عبد الرحمن', at: '2026-12-06 17:05' },
    { key: 'ticket', who: 'نورهان سعيد', at: '2026-12-05 11:20' },
  ],
};

/* Every call is a promise with a short delay, so a screen already has its loading state in place for the day the
   body becomes a real request. */
const later = <T>(value: T, ms = 140): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(value), ms));

/* الدور يأتي من علم على الحساب نفسه، لا من قائمة بريد: البريد ليس هوية، والقائمة ليست صلاحية.
   الفرض الحقيقي للسيرفر حين يوجد؛ هذه بوابة الواجهة. */
export function staffRole(role: string | null | undefined): Role | null {
  return role === 'owner' || role === 'admin' || role === 'editor' || role === 'moderator' ? role : null;
}

export const adminApi = {
  stats: () => later(STATS),
  users: () => later(USERS),
  user: (id: string) => later(USERS.find((u) => u.id === id) ?? null),
  subscriberOf: (name: string) => later(SUBSCRIBERS.find((x) => x.name === name) ?? null),
  reportsBy: (name: string) => later(QUEUE.filter((q) => q.author === name)),
  lessons: () => later(LESSONS),
  subscribers: () => later(SUBSCRIBERS),
  transactions: () => later(TRANSACTIONS),
  coupons: () => later(COUPONS),
  queue: () => later(QUEUE),
  tickets: () => later(TICKETS),
  audit: () => later(AUDIT),
  questions: () => later(QUESTIONS),
  media: () => later(MEDIA),
  tags: () => later(TAGS),
  sections: () => later(SECTIONS),
  banned: () => later(BANNED),
  blockedWords: () => later(BLOCKED_WORDS),
  posts: () => later(POSTS),
  articles: () => later(ARTICLES),
  canned: () => later(CANNED),
};

/* The panel's content is local sample data, so a screen can draw it in its very first frame instead of showing an
   empty box that fills a moment later and moves everything under it. The promise API above stays the shape a real
   request will take; these readers are what a screen seeds its first render with. */
export const adminData = {
  stats: () => STATS,
  users: () => USERS,
  user: (id: string) => USERS.find((u) => u.id === id) ?? null,
  subscriberOf: (name: string) => SUBSCRIBERS.find((x) => x.name === name) ?? null,
  reportsBy: (name: string) => QUEUE.filter((q) => q.author === name),
  lessons: () => LESSONS,
  subscribers: () => SUBSCRIBERS,
  transactions: () => TRANSACTIONS,
  coupons: () => COUPONS,
  queue: () => QUEUE,
  tickets: () => TICKETS,
  audit: () => AUDIT,
  questions: () => QUESTIONS,
  media: () => MEDIA,
  tags: () => TAGS,
  sections: () => SECTIONS,
  banned: () => BANNED,
  blockedWords: () => BLOCKED_WORDS,
  posts: () => POSTS,
  articles: () => ARTICLES,
  canned: () => CANNED,
};
