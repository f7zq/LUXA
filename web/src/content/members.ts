/* The people a comment can mention. They are the sample members the rest of the app already shows, so a
   mention always points at someone the reader has seen. The handle is language-neutral and is the only thing
   written into the comment; names and initials come from the dictionary so each language reads in its script. */
export type MemberKey =
  | 'salma' | 'yousef' | 'mariam' | 'nourhan' | 'karim' | 'mohamed' | 'nour' | 'ahmed'
  | 'salma_adel' | 'yasser_mounir' | 'hoda_samir' | 'omar_zaki';

export type Member = { key: MemberKey; handle: string };

export const members: Member[] = [
  { key: 'salma', handle: 'UR_salma_r' },
  { key: 'yousef', handle: 'UR_yousef_k' },
  { key: 'mariam', handle: 'UR_mariam_g' },
  { key: 'nourhan', handle: 'UR_nourhan_s' },
  { key: 'karim', handle: 'UR_karim_f' },
  { key: 'mohamed', handle: 'UR_mohamed_a' },
  { key: 'nour', handle: 'UR_nour_h' },
  { key: 'ahmed', handle: 'UR_ahmed_s' },
  { key: 'salma_adel', handle: 'UR_salma_a' },
  { key: 'yasser_mounir', handle: 'UR_yasser_m' },
  { key: 'hoda_samir', handle: 'UR_hoda_s' },
  { key: 'omar_zaki', handle: 'UR_omar_z' },
];

/** The member behind each home story, in the order the story row shows them. A story is written by a member,
    so replying to it mentions that member the same way replying to their comment does. */
export const storyAuthors: MemberKey[] = ['salma', 'yousef', 'karim', 'mariam'];

export function handleOf(key: MemberKey | string): string {
  return members.find((m) => m.key === key)?.handle ?? '';
}

export function memberByHandle(handle: string): Member | undefined {
  const h = handle.trim().toLowerCase();
  return members.find((m) => m.handle.toLowerCase() === h);
}

/** True for a handle that belongs to a member, so the renderer only decorates people it can open. */
export function isMemberHandle(handle: string): boolean {
  return memberByHandle(handle) !== undefined;
}
