// One place for the rules the forms check (the database repeats the important ones; it is the real gate).
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const USERNAME_RE = /^[a-z][a-z0-9_]{2,19}$/;
export const MIN_PASSWORD = 12;
export const KIDS_UNDER = 13;
export const isKidYear = (year: string): boolean => year.length === 4 && new Date().getFullYear() - Number(year) < KIDS_UNDER;
export const isBirthYear = (y: number): boolean => y >= 1900 && y <= new Date().getFullYear();
export function passwordScore(p: string): 0 | 1 | 2 | 3 | 4 {
  if (p.length < 6) return 0;
  let s = 0;
  if (p.length >= MIN_PASSWORD) s++;
  if (p.length >= 14) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  if (/^(.)\1+$/.test(p) || /^(password|12345678|qwertyui)/i.test(p)) s = 0;
  return Math.min(4, s) as 0 | 1 | 2 | 3 | 4;
}
