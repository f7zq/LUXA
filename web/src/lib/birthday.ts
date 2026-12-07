/* Birthdays. The date lives on the profile as yyyy-mm-dd, and the celebration fires once per calendar day, so the
   day it was already seen is kept next to the gift it paid out. */

export const BIRTHDAY_GIFT_POINTS = 100;

const SEEN_KEY = 'luxa-birthday-seen';
const GIFT_KEY = 'luxa-birthday-gift';

export function dayKey(now = new Date()): string {
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function isBirthdayToday(birthDate: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return false;
  const [, month, day] = birthDate.split('-').map(Number);
  return month === now.getMonth() + 1 && day === now.getDate();
}

export function seenToday(now = new Date()): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === dayKey(now);
  } catch {
    return false;
  }
}

export function markSeen(now = new Date()): void {
  try {
    localStorage.setItem(SEEN_KEY, dayKey(now));
  } catch {
    /* private mode: the celebration simply shows again on the next open */
  }
}

/* The gift lands once per day even if the tab is reloaded before the celebration is dismissed. */
export function giftTaken(now = new Date()): boolean {
  try {
    return localStorage.getItem(GIFT_KEY) === dayKey(now);
  } catch {
    return false;
  }
}

export function takeGift(now = new Date()): void {
  try {
    localStorage.setItem(GIFT_KEY, dayKey(now));
  } catch {
    /* nothing to remember */
  }
}
