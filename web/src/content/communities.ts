import type { Dict } from './strings.en';

/* 12-SITE-IA · C9: one table from a community id to the name the reader sees.
   The store keeps ids (it is what a membership row holds), so every screen that shows a community
   reads the name from here instead of printing the id. The ids follow the order of
   t.communities.cards, and `featured` is the highlighted community at the top of /communities. */
export const COMMUNITY_IDS = ['reading', 'listening', 'learners', 'featured'] as const;

export type CommunityId = (typeof COMMUNITY_IDS)[number];

export function communityName(t: Dict, id: string): string {
  if (id === 'featured') return t.communities.featured.title;
  const i = COMMUNITY_IDS.indexOf(id as CommunityId);
  const card = i >= 0 ? t.communities.cards[i] : undefined;
  return card ? card.name : id;
}
