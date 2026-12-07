/* The stories the ring draws, as records rather than sentences: a member, how many pieces they posted, whether
   each one is text or video, and when. The ring groups them by member and orders the members by their newest
   piece, so the row is as long as the data is. No server here, so this is the seed a server would replace. */

export type SeedStory = { id: string; member: string; kind: 'text' | 'video'; body: string; at: string };

const mins = (n: number): string => new Date(Date.now() - n * 60000).toISOString();

export const SEED_STORIES: SeedStory[] = [
  { id: 'st-01', member: 'mariam', kind: 'text', body: 'مراجعة سريعة لكلمات درس المقهى.', at: mins(18) },
  { id: 'st-02', member: 'mariam', kind: 'video', body: 'تسجيل قصير لنطق الكلمات.', at: mins(24) },
  { id: 'st-03', member: 'mariam', kind: 'text', body: 'سؤال: متى نستخدم the ومتى لا؟', at: mins(96) },
  { id: 'st-04', member: 'yousef', kind: 'text', body: 'كلمة اليوم: gather.', at: mins(42) },
  { id: 'st-05', member: 'yousef', kind: 'video', body: 'جملة من درس السوق.', at: mins(150) },
  { id: 'st-06', member: 'salma', kind: 'text', body: 'قراءة صفحة من قصة أسوان.', at: mins(63) },
  { id: 'st-07', member: 'salma', kind: 'text', body: 'ملاحظة على النطق.', at: mins(210) },
  { id: 'st-08', member: 'nourhan', kind: 'video', body: 'تدريب استماع قصير.', at: mins(88) },
  { id: 'st-09', member: 'karim', kind: 'text', body: 'خطأ شائع: buyed بدل bought.', at: mins(120) },
  { id: 'st-10', member: 'karim', kind: 'text', body: 'مراجعة قبل المبارزة.', at: mins(240) },
  { id: 'st-11', member: 'nour', kind: 'video', body: 'مقطع من غرفة الصوت.', at: mins(175) },
  { id: 'st-12', member: 'ahmed', kind: 'text', body: 'خمس كلمات جديدة اليوم.', at: mins(300) },
  { id: 'st-13', member: 'mohamed', kind: 'text', body: 'أول أسبوع لي هنا.', at: mins(360) },
  { id: 'st-14', member: 'hoda_samir', kind: 'video', body: 'قراءة بصوت عالٍ.', at: mins(420) },
  { id: 'st-15', member: 'yasser_mounir', kind: 'text', body: 'سؤال عن زمن المضارع التام.', at: mins(500) },
  { id: 'st-16', member: 'omar_zaki', kind: 'text', body: 'تسجيل حضور مسار B1.', at: mins(600) },
  { id: 'st-17', member: 'salma_adel', kind: 'video', body: 'تحدي التهجئة اليوم.', at: mins(700) },
];

export type StoryRing = { key: string; stories: SeedStory[] };

/** The member rings, newest member first, one ring per member. */
export function storyRings(): StoryRing[] {
  const byMember = new Map<string, SeedStory[]>();
  for (const s of SEED_STORIES) {
    const list = byMember.get(s.member) ?? [];
    list.push(s);
    byMember.set(s.member, list);
  }
  return [...byMember.entries()]
    .map(([key, stories]) => ({ key, stories: stories.slice().sort((a, b) => a.at.localeCompare(b.at)) }))
    .sort((a, b) => (b.stories[0]?.at ?? '').localeCompare(a.stories[0]?.at ?? ''));
}
