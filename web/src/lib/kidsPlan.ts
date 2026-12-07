import { ageYears } from '../birth';

/* The kids plan, in one place. Its monthly price is not set here: it is one of the four prices the owner sets on
   the admin screen (see lib/prices.ts), and the plan shows without a number until he sets it. */

export const KIDS_TIER = 'teen';

/* Under 18 at the moment of checking. A birth date that is missing or not a real past date counts as an adult,
   because the sign-up form refuses those before an account exists. */
export function isMinor(birthDate: string, now = new Date()): boolean {
  const age = ageYears(birthDate, now);
  return age > 0 && age < 18;
}

/* The account stays shut until the paid kids plan is actually on: an order under review is not activation. */
export function kidsLocked(state: { signedIn: boolean; plan: string; profile: { birthDate: string } }, now = new Date()): boolean {
  return state.signedIn && state.plan !== 'plus' && isMinor(state.profile.birthDate, now);
}
