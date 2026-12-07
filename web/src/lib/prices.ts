import { useStored } from './useStored';

/* The plan prices are the owner's to set, not the build's. Nothing here carries a default number: a plan whose
   price has not been set shows without one, and the price editor on the admin screen writes the four values.
   They are kept on the device, because this build has no server behind it. */

export type PlanId = 'm1' | 'm2' | 'y1' | 'kids';

export type Prices = Record<PlanId, number | null>;

export const PRICES_KEY = 'luxa-plan-prices';

export const NO_PRICES: Prices = { m1: null, m2: null, y1: null, kids: null };

/* One store for every screen that shows a price, so the admin editor, the pricing page and the subscription
   screen read the same four numbers. */
export function usePrices() {
  return useStored<Prices>(PRICES_KEY, NO_PRICES);
}

export const monthsOf = (id: PlanId): number => (id === 'm1' || id === 'kids' ? 1 : id === 'm2' ? 2 : 12);

/* The discount is worked out from the numbers the owner typed, so the label moves with them instead of sitting
   on a fixed percentage: two months against two monthly prices, a year against twelve. No monthly price means
   no discount label, because there is nothing to compare against. */
export function discountOf(price: number | null, monthly: number | null, months: number): number | null {
  if (price === null || monthly === null || monthly <= 0 || months <= 1) return null;
  const pct = Math.round((1 - price / (monthly * months)) * 100);
  return pct > 0 ? pct : null;
}

export const priceText = (n: number) => n.toLocaleString('en-US');
