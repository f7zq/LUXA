/* The stories the ring draws, as records rather than sentences: a member, how many pieces they posted, whether
   each one is text or video, and when. The ring groups them by member and orders the members by their newest
   piece, so the row is as long as the data is. No server here, so this is the seed a server would replace. */

export type SeedStory = { id: string; member: string; kind: 'text' | 'video'; body: string; at: string };


export const SEED_STORIES: SeedStory[] = [];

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
