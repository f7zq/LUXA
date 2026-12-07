/* One place for how long a piece of writing may be. The numbers are the ceiling the field itself enforces, so a
   paste is cut to the same length typing is, and the counter beside the field says how much room is left. */
export const CAPS = {
  post: 2000,
  comment: 1000,
  message: 2000,
  story: 500,
} as const;

/** true when the field is close enough to its cap that the counter should show. */
export const nearCap = (length: number, cap: number): boolean => length >= cap * 0.6;
