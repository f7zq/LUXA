import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as api from './api';
import { streakCheck, reminderCheck } from '../chat/api';
import { inviteClaim } from '../points/api';
import { deviceHash } from './device';

type State = { status: 'loading' | 'out' | 'in'; me: api.Me | null };
type Ctx = State & { reload: () => Promise<api.Me | null>; logout: () => Promise<void>; onSignedIn: () => Promise<api.Me | null> };
const C = createContext<Ctx | null>(null);
export function useAuth(): Ctx {
  const c = useContext(C);
  if (!c) throw new Error('AuthProvider missing');
  return c;
}
let inviteTried = false;
const REF_KEY = 'luxa.ref';
/** A ?ref= code from a shared link is kept until the member signs in, then claimed once and forgotten. */
function pendingRef(): string | null {
  try {
    const q = new URLSearchParams(location.search).get('ref');
    if (q) localStorage.setItem(REF_KEY, q);
    return localStorage.getItem(REF_KEY);
  } catch { return null; }
}
let streakChecked = false; // the streak warning is asked for once per page load, not on every reload
let registeredFor = ''; // user id whose device was already registered in this page load
/** Registers this device; returns false only when the device is blocked. Any other failure is ignored (it must never stop a sign-in). */
async function deviceAllowed(userId: string): Promise<boolean> {
  if (registeredFor === userId) return true;
  try { await api.registerDevice(await deviceHash()); registeredFor = userId; return true; }
  catch (e) { return !(e instanceof api.ApiError && e.status === 403); }
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [st, setSt] = useState<State>({ status: api.getSession() ? 'loading' : 'out', me: null });
  const reload = useCallback(async () => {
    if (!api.getSession()) { setSt({ status: 'out', me: null }); return null; }
    try {
      const m = await api.me();
      if (!(await deviceAllowed(m.id))) { await api.signOut(); setSt({ status: 'out', me: null }); return null; }
      setSt({ status: 'in', me: m });
      if (!streakChecked) { streakChecked = true; void streakCheck().catch(() => {}); void reminderCheck().catch(() => {}); }
      if (!inviteTried) {
        inviteTried = true;
        const ref = pendingRef();
        if (ref) void inviteClaim(ref).then(() => { try { localStorage.removeItem(REF_KEY); } catch { /* private mode */ } }).catch(() => {});
      }
      return m;
    }
    catch (e) {
      if (e instanceof api.ApiError && e.status === 0) { setSt((s) => (s.status === 'loading' ? { status: 'out', me: null } : s)); return null; }
      api.setSession(null); setSt({ status: 'out', me: null }); return null;
    }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === 'luxa.session') { api.setSession(null); void reload(); } };
    addEventListener('storage', on);
    return () => removeEventListener('storage', on);
  }, [reload]);
  // A light "still here" ping while a signed-in page is visible, so the panel can show how many are online.
  const signedIn = st.status === 'in';
  useEffect(() => {
    if (!signedIn) return;
    const ping = () => { if (!document.hidden) void api.rpc('presence_ping').catch(() => undefined); };
    ping();
    const id = setInterval(ping, 180000);
    return () => clearInterval(id);
  }, [signedIn]);
  const logout = useCallback(async () => { await api.signOut(); setSt({ status: 'out', me: null }); }, []);
  const v = useMemo<Ctx>(() => ({ ...st, reload, logout, onSignedIn: reload }), [st, reload, logout]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
