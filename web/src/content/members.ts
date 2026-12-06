/* The people a comment can mention. They are the sample members the rest of the app already shows, so a
   mention always points at someone the reader has seen. The handle is language-neutral and is the only thing
   written into the comment; names and initials come from the dictionary so each language reads in its script. */
export type MemberKey = 'salma' | 'yousef' | 'mariam' | 'nourhan' | 'karim' | 'mohamed' | 'nour' | 'ahmed';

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
];

export function memberByHandle(handle: string): Member | undefined {
  const h = handle.trim().toLowerCase();
  return members.find((m) => m.handle.toLowerCase() === h);
}

/** True for a handle that belongs to a member, so the renderer only decorates people it can open. */
export function isMemberHandle(handle: string): boolean {
  return memberByHandle(handle) !== undefined;
}
