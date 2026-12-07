/* A heavy dataset for the load test the owner asked for: five thousand posts, twenty thousand comments,
   two hundred stories, three thousand messages, two thousand members.

   Nothing here is written to storage. The records are built in the browser from a fixed seed, so the same seed
   gives the same records on every device and every reload, and the only thing the store keeps is the switch that
   says the heavy set is on. That is what a busy platform's server would send down the wire; keeping it out of
   localStorage keeps the quota honest instead of filling it with test rows. */

export type SAuthor = { key: string; name: string; handle: string; initials: string; long?: boolean };

export type SPost = {
  id: string;
  author: SAuthor;
  community: string;
  body: string;
  at: string;
  likes: number;
  comments: number;
  shares: number;
};

export type SComment = { id: string; post: string; author: SAuthor; body: string; at: string; likes: number };

export type SMessage = { id: string; from: 'me' | 'them'; text: string; at: string; long?: boolean };

export type SThread = { id: string; author: SAuthor; group: boolean; at: string; unread: number; messages: SMessage[] };

export type SNotice = {
  id: string;
  kind: 'comment' | 'follow' | 'mention' | 'reply' | 'system';
  name: string;
  handle: string;
  text: string;
  sub: string;
  at: string;
  unread: boolean;
};

export type SStoryPiece = { id: string; member: SAuthor; body: string; at: string; video: boolean };

export type SMember = { author: SAuthor; bio: string; followers: number; posts: number; joined: string };

export type StressData = {
  members: SMember[];
  posts: SPost[];
  comments: Map<string, SComment[]>;
  threads: SThread[];
  notices: SNotice[];
  stories: SStoryPiece[];
  builtMs: number;
};

/** The numbers the admin control states on screen, so the label and the dataset can never drift apart. */
export const STRESS_COUNTS = { posts: 5000, comments: 20000, stories: 200, messages: 3000, members: 2000, notices: 1000, threads: 60 };

const FIRST = ['مريم', 'يوسف', 'نورهان', 'كريم', 'سلوى', 'أحمد', 'هدى', 'عمر', 'ليلى', 'طارق', 'سلمى', 'حسن', 'دينا', 'خالد', 'منى', 'رامي', 'أمنية', 'باسم', 'فاطمة', 'شريف', 'هبة', 'محمود', 'ندى', 'سامح', 'ريم', 'عادل', 'إيمان', 'مصطفى', 'جميلة', 'ياسر', 'سارة', 'عمرو', 'بسمة', 'زياد', 'أسماء', 'فادي', 'نور', 'أنس', 'ملك', 'سيف'];

const FAMILY = ['الجندي', 'كامل', 'سعيد', 'فؤاد', 'عبد الرحمن', 'الشريف', 'سامي', 'الجوهري', 'حسن', 'إبراهيم', 'النجار', 'الشاذلي', 'عبد الله', 'سليمان', 'رمضان', 'الطحاوي', 'منصور', 'قنديل', 'البدري', 'زكي', 'شعبان', 'عوض', 'الفولي', 'الديب', 'حجازي', 'سالم', 'الغزالي', 'مبارك', 'قاسم', 'الأنصاري', 'الشامي', 'بدوي', 'الجزار', 'الطيب', 'نصار', 'الخولي'];

/* A few names are deliberately as long as a real profile can be, because a long name is what pushes a row
   apart on a phone. */
const LONG_NAMES = [
  'عبد الرحمن محمد صلاح الدين الجوهري الشاذلي',
  'فاطمة الزهراء أحمد عبد العزيز الأنصاري',
  'نور الدين مصطفى كامل عبد الحميد الطحاوي',
  'أميرة ياسر سيد إبراهيم الشامي البدري',
];

const SENTENCES = [
  'بدأت أقرأ كل يوم عشر دقائق قبل النوم، والفرق في المفردات صار واضحًا بعد أسبوعين.',
  'أعجبني الدرس الثاني أكثر من الأول، خصوصًا الجزء الذي يشرح الفرق بين الكلمتين.',
  'هل ينفع أن أعيد الوحدة كاملة أم أكتفي بالتدريب في نهايتها؟',
  'كتبت خمس جمل بنفسي واستخدمت فيها الكلمات الجديدة، وأحس أني بدأت أفكر بالإنجليزية.',
  'المحادثة القصيرة في نهاية الدرس مفيدة أكثر من الحفظ، لأنها تجبرني على التركيب.',
  'أخطأت في ثلاثة أسئلة اليوم، وراجعت معناها من القاموس وثبتت.',
  'أقترح أن نضيف تمرينًا قصيرًا على النطق بجانب كل كلمة جديدة.',
  'القراءة بصوت عال ساعدتني كثيرًا، حتى لو أخطأت في النطق في البداية.',
  'أحفظ الكلمات بالسياق لا بالترجمة، والنتيجة أفضل بكثير من قبل.',
  'اليوم أنهيت الوحدة الأولى كاملة، وأول مرة أحس أن التقدم قابل للقياس.',
  'أفضل وقت للمراجعة عندي بعد صلاة الفجر، العقل يكون صافيًا.',
  'هل هناك فرق حقيقي بين المكتبة والقصص القصيرة من ناحية المستوى؟',
  'أعدت كتابة الفقرة مرتين حتى صارت طبيعية، والثالثة كانت أسهل.',
  'أشكر من كتب الدليل، الشرح مختصر وواضح من غير حشو.',
  'بدأت أستخدم الكلمات في الشات مع صديقي، وهو لاحظ الفرق.',
  'المشكلة عندي في الاستماع لا في القراءة، أتمنى تمارين صوت أكثر.',
  'حاولت أشرح القاعدة لأخي الصغير ونجحت، وده أثبت لي إني فهمتها.',
  'التكرار المتباعد أنفع من المراجعة الطويلة مرة واحدة، جربت الاتنين.',
  'أخذت اختبار المستوى وطلع لي أعلى من تقديري، فرحت جدًا.',
  'النص الطويل في نهاية الوحدة يحتاج وقتًا، لكنه أفضل تدريب.',
];

const COMMUNITIES = ['قسم الأسئلة', 'القراءة اليومية', 'المفردات', 'النحو', 'الكتابة', 'الاستماع', 'الترجمة', 'الكتب', 'المحادثة', 'التحفيز'];

const LONG_URL =
  'https://example.com/learning/units/unit-one/lessons/lesson-three/exercises/listening?source=community&ref=post_8421&campaign=weekly_digest&utm_medium=feed&utm_term=long_link_test';

/* A fixed seed, so the same records come back on every reload and every device: two runs of the measurement
   compare the same rows. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rnd: () => number, list: T[]): T {
  return list[Math.floor(rnd() * list.length)];
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

function makeAuthors(rnd: () => number, count: number): SAuthor[] {
  const out: SAuthor[] = [];
  for (let i = 0; i < count; i += 1) {
    const long = i < LONG_NAMES.length;
    const first = pick(rnd, FIRST);
    const family = pick(rnd, FAMILY);
    const name = long ? LONG_NAMES[i] : `${first} ${family}`;
    const handle = long
      ? `UR_abd_alrahman_mohamed_salah_eldeen_elshazly_${i}`
      : `UR_${['mariam', 'yousef', 'nourhan', 'karim', 'salwa', 'ahmed', 'hoda', 'omar', 'layla', 'tarek'][i % 10]}_${i}`;
    out.push({ key: `sm-${i}`, name, handle, initials: name.slice(0, 1), long });
  }
  return out;
}

function makeBody(rnd: () => number, min: number, max: number): string {
  const n = min + Math.floor(rnd() * (max - min + 1));
  const parts: string[] = [];
  for (let i = 0; i < n; i += 1) parts.push(SENTENCES[Math.floor(rnd() * SENTENCES.length)]);
  return parts.join(' ');
}

let cache: StressData | null = null;

/** The heavy dataset, built once per session. The build time is kept so the report can state it. */
export function stressData(): StressData {
  if (cache) return cache;
  const started = performance.now();
  const rnd = mulberry32(20261207);
  const authors = makeAuthors(rnd, STRESS_COUNTS.members);

  const members: SMember[] = authors.map((author) => ({
    author,
    bio: makeBody(rnd, 1, 2),
    followers: Math.floor(rnd() * 4000),
    posts: Math.floor(rnd() * 90),
    joined: isoHoursAgo(Math.floor(rnd() * 24 * 400)),
  }));

  /* Posts: a handful carry the very long body, the long link and the long author name, because those are the
     rows that break a layout and cost the most to lay out. */
  const posts: SPost[] = [];
  for (let i = 0; i < STRESS_COUNTS.posts; i += 1) {
    const author = authors[Math.floor(rnd() * authors.length)];
    const heavy = i < 40;
    let body = makeBody(rnd, 1, heavy ? 9 : 3);
    if (i % 97 === 0) body = `${body} ${LONG_URL}`;
    posts.push({
      id: `sp-${i}`,
      author,
      community: COMMUNITIES[Math.floor(rnd() * COMMUNITIES.length)],
      body,
      at: isoHoursAgo(rnd() * 48),
      likes: Math.floor(rnd() * 900),
      comments: 0,
      shares: Math.floor(rnd() * 40),
    });
  }

  /* Twenty thousand comments over the five thousand posts. The first posts carry thousands each, so opening one
     of them is the worst case a reader can hit, and the rest sit at a couple each. */
  const comments = new Map<string, SComment[]>();
  const quota = new Map<string, number>();
  quota.set('sp-0', 3000);
  quota.set('sp-1', 2000);
  for (let i = 2; i < 10; i += 1) quota.set(`sp-${i}`, 500);
  let left = STRESS_COUNTS.comments - 3000 - 2000 - 8 * 500;
  for (let i = 10; i < STRESS_COUNTS.posts; i += 1) {
    /* every seventh post stays empty, so an empty thread is on screen too */
    const n = i % 7 === 0 ? 0 : Math.floor(rnd() * 3);
    quota.set(`sp-${i}`, n);
    left -= n;
  }
  /* whatever the small posts did not take goes to the two heaviest, so the total is exact */
  quota.set('sp-0', 3000 + Math.max(0, left));
  for (const [postId, n] of quota) {
    if (n <= 0) continue;
    const list: SComment[] = [];
    for (let k = 0; k < n; k += 1) {
      list.push({
        id: `${postId}-c${k}`,
        post: postId,
        author: authors[Math.floor(rnd() * authors.length)],
        body: makeBody(rnd, 1, k % 23 === 0 ? 4 : 1),
        at: isoHoursAgo(rnd() * 48),
        likes: Math.floor(rnd() * 60),
      });
    }
    comments.set(postId, list);
  }
  for (const post of posts) post.comments = comments.get(post.id)?.length ?? 0;

  /* Three thousand messages across sixty threads: the first thread is the long one. */
  const threads: SThread[] = [];
  const perThread: number[] = [600];
  let rest = STRESS_COUNTS.messages - 600;
  for (let i = 1; i < STRESS_COUNTS.threads; i += 1) {
    const n = Math.max(4, Math.floor(rest / (STRESS_COUNTS.threads - i)));
    perThread.push(n);
    rest -= n;
  }
  perThread[1] += rest;
  for (let i = 0; i < STRESS_COUNTS.threads; i += 1) {
    const author = authors[i];
    const messages: SMessage[] = [];
    for (let k = 0; k < perThread[i]; k += 1) {
      messages.push({
        id: `tm-${i}-${k}`,
        from: k % 2 === 0 ? 'them' : 'me',
        text: makeBody(rnd, 1, k % 31 === 0 ? 5 : 1),
        at: isoHoursAgo((perThread[i] - k) * 0.05),
        long: k % 31 === 0,
      });
    }
    threads.push({ id: `st-${i}`, author, group: i % 6 === 0, at: messages[messages.length - 1].at, unread: i % 4 === 0 ? 1 + Math.floor(rnd() * 9) : 0, messages });
  }

  /* Two hundred story pieces over the members who post most, one to three each. */
  const stories: SStoryPiece[] = [];
  for (let i = 0; i < STRESS_COUNTS.stories; i += 1) {
    const author = authors[i % 140];
    stories.push({ id: `ss-${i}`, member: author, body: makeBody(rnd, 1, 2), at: isoHoursAgo(rnd() * 20), video: i % 5 === 0 });
  }

  /* A thousand notices, so the notifications column is a real column and not six rows. */
  const kinds: SNotice['kind'][] = ['comment', 'follow', 'mention', 'reply', 'system'];
  const notices: SNotice[] = [];
  for (let i = 0; i < STRESS_COUNTS.notices; i += 1) {
    const author = authors[Math.floor(rnd() * authors.length)];
    const kind = kinds[i % kinds.length];
    notices.push({
      id: `sn-${i}`,
      kind,
      name: author.name,
      handle: author.handle,
      text: makeBody(rnd, 1, 1),
      sub: `${COMMUNITIES[i % COMMUNITIES.length]} · ${1 + (i % 9)} ${kind === 'system' ? 'تحديث' : 'إشعار'}`,
      at: isoHoursAgo(rnd() * 72),
      unread: i % 3 === 0,
    });
  }

  cache = { members, posts, comments, threads, notices, stories, builtMs: performance.now() - started };
  return cache;
}

/** Everything the switch clears, so a reload starts from the sample content again. */
export function forgetStressData() {
  cache = null;
}

/** Story rings for the heavy set: one ring per member who has pieces, newest first, at most three each. */
export function stressRings(): { author: SAuthor; pieces: SStoryPiece[] }[] {
  const { stories } = stressData();
  const byMember = new Map<string, SStoryPiece[]>();
  for (const piece of stories) {
    const list = byMember.get(piece.member.key) ?? [];
    list.push(piece);
    byMember.set(piece.member.key, list);
  }
  return Array.from(byMember.values())
    .map((pieces) => ({ author: pieces[0].member, pieces }))
    .sort((a, b) => (a.pieces[0].at < b.pieces[0].at ? 1 : -1));
}

export type StressHit = { kind: 'post' | 'member'; id: string; title: string; sub: string; to: string };

/** The search the heavy set answers: posts by body and members by name or handle. Bounded, so the page never
    renders more rows than a person can scroll. */
export function stressSearch(q: string, limit = 400): StressHit[] {
  const term = q.trim().toLowerCase();
  if (term.length < 2) return [];
  const { posts, members } = stressData();
  const out: StressHit[] = [];
  for (const m of members) {
    if (m.author.name.toLowerCase().includes(term) || m.author.handle.toLowerCase().includes(term)) {
      out.push({ kind: 'member', id: m.author.key, title: m.author.name, sub: m.author.handle, to: `/u/${m.author.handle}` });
      if (out.length >= limit) return out;
    }
  }
  for (const p of posts) {
    if (p.body.toLowerCase().includes(term)) {
      out.push({ kind: 'post', id: p.id, title: p.body.slice(0, 90), sub: p.author.name, to: '/community/hub' });
      if (out.length >= limit) return out;
    }
  }
  return out;
}
