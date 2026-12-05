// The one call a locked account may make: what the lock is and which kids packages lift it. The server decides.
import { rpc } from '../auth/api';

export type LockPlan = { code: string; months: number; price: number; name: string };
export type LockInfo = { locked: boolean; plans: LockPlan[] };

export const lockInfo = () => rpc('kids_lock_info') as Promise<LockInfo>;
