// One call per session, shared by every slot on the page. The answer is remembered for the session and asked again when
// the account changes: a member who buys support or whose ads the owner blocked stops seeing them on the next page.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { adState, type AdPlace, type AdSlotInfo, type AdState } from './api';

type Ctx = { state: AdState; slot: (p: AdPlace) => AdSlotInfo | null };

const AdsCtx = createContext<Ctx>({ state: { on: false }, slot: () => null });

export function AdsProvider({ children }: { children: ReactNode }) {
  const { status, me } = useAuth();
  const [state, setState] = useState<AdState>({ on: false });
  const asked = useRef<string>('');
  const who = status === 'in' ? (me?.id ?? 'member') : status;

  useEffect(() => {
    if (who === 'loading' || who === asked.current) return;
    asked.current = who;
    let live = true;
    adState().then((s) => { if (live) setState(s && typeof s.on === 'boolean' ? s : { on: false }); }).catch(() => { if (live) setState({ on: false }); });
    return () => { live = false; };
  }, [who]);

  const slot = useCallback((p: AdPlace): AdSlotInfo | null => {
    if (!state.on) return null;
    return (state.slots ?? []).find((s) => s.slot === p) ?? null;
  }, [state]);

  const value = useMemo(() => ({ state, slot }), [state, slot]);
  return <AdsCtx.Provider value={value}>{children}</AdsCtx.Provider>;
}

export const useAds = (): Ctx => useContext(AdsCtx);
