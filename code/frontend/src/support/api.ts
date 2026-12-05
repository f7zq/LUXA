// The support page's server reads. Amounts, the period switch and the thanks wall all come from settings,
// and the whole page is closed until the owner opens it.
import { pub, rpc } from '../auth/api';

export type SupportConfig = {
  enabled: boolean; message: string; contact: string; period: 'once' | 'month' | 'both';
  thanks_wall: boolean; amounts: number[]; free_min: number; free_max: number; ad_free_days: number;
};
export type SupportIntent = { ref: string; amount: number; period: 'once' | 'month'; status: string };

// the page must be able to say it is closed to a visitor with no account
export const supportConfig = () => pub('support_config') as Promise<SupportConfig>;
export const supportIntent = (amount: number, period: 'once' | 'month') =>
  rpc('support_intent', { p_amount: amount, p_period: period }) as Promise<SupportIntent>;
