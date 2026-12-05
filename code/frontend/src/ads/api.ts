// Ads, phase 12. The server decides whether ads are on, which places are open and whether this visitor may see them;
// this side only asks and draws. Nothing here runs while the master switch is off, so a visitor with ads off pays for
// one small call and nothing else.
import { pub } from '../auth/api';

export type AdPlace = 'feed' | 'games' | 'lessons' | 'board' | 'drills' | 'pages' | 'chat';
export type AdSlotInfo = { slot: AdPlace; repeat: number; unit: string | null };
export type AdState = { on: boolean; publisher?: string; test?: boolean; kid?: boolean; slots?: AdSlotInfo[] };

export const adState = () => pub('ad_state', {}) as Promise<AdState>;
