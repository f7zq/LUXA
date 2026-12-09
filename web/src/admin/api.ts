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

const USERS: AdminUser[] = [];

const LESSONS: Lesson[] = [];

const SUBSCRIBERS: Subscriber[] = [];

/* The paying members, read off the same seeded rows the admin panel shows, so a mark on a name can never
   disagree with the subscribers table. A trial, an ended plan and a cancelled one are not paying. */
export const PLUS_MEMBER_NAMES: string[] = SUBSCRIBERS.filter(
  (s) => s.plan !== 'none' && (s.state === 'active' || s.state === 'late'),
).map((s) => s.name);

const TRANSACTIONS: Transaction[] = [];

const COUPONS: Coupon[] = [];

const QUEUE: QueueItem[] = [];

const TICKETS: Ticket[] = [];

const AUDIT: AuditEntry[] = [];

const QUESTIONS: Question[] = [];

const MEDIA: MediaFile[] = [];

const TAGS: Tag[] = [];

export type Section = { id: string; name: string; posts: number; state: 'open' | 'slow' | 'closed' };
export type Banned = { id: string; name: string; until: string; reason: string };

const SECTIONS: Section[] = [];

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

const ARTICLES: HelpArticle[] = [];

const CANNED: CannedReply[] = [];

const BLOCKED_WORDS = ['كلمة محظورة ١', 'كلمة محظورة ٢', 'كلمة محظورة ٣'];

/* Thirty days of movement, oldest first, so the range filter has something real to slice. The days are the last
   thirty real dates up to today: counting on from a fixed day invented the 32nd of December. */
const SERIES: DayPoint[] = Array.from({ length: 30 }, (_, i) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - (29 - i));
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const signups = 4 + ((i * 7) % 9);
  return { day: key, signups, revenue: signups * 450 };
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
