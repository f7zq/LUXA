// Public page data: the price list and the contact block. Both are open calls on the server, both are rate limited,
// and neither carries a wallet number.
import { pub, rpc } from '../auth/api';

export type PublicPlan = { code: string; name: string; name_en: string | null; months: number; price: number; segment: 'adult' | 'under18' | 'family' };
export type PublicContact = { address: string; phone: string; email: string; support: string };
export type ClosureInfo = { closed: boolean; purge_after: string | null; days: number };

export const publicPlans = () => pub('public_plans') as Promise<{ plans: PublicPlan[] }>;
export const publicContact = () => pub('public_contact') as Promise<PublicContact>;
/** The owner's own words for a fixed page, or an empty string, which means the built-in text. */
export const publicPage = (kind: 'privacy' | 'terms') => pub('public_page', { p_kind: kind }) as Promise<{ body: string }>;
/** A closed account's own state: how long its data stays before it is erased. */
export const closureInfo = () => rpc('closure_info') as Promise<ClosureInfo>;
