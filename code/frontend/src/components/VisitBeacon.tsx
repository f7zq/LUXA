// Where visitors come from (phase 12). A signed-out visit is counted once per page per browser session: the route,
// the referring host and any campaign tag. Nothing about the person is sent or kept: no account, no address, no
// cookie, no user agent. A member's own navigation is not counted here; the site already counts what members do.
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { pub } from '../auth/api';

const HOST = /^(?:[a-z][a-z0-9+.-]*:\/\/)?([^/:?#]+)/i;

/** The host a visitor came from, or direct when there is none. */
export function sourceOf(referrer: string, here: string): string {
  const m = HOST.exec(referrer.trim());
  if (!m) return 'direct';
  const host = m[1].toLowerCase();
  if (host === here.toLowerCase()) return 'internal';
  return host;
}

export function VisitBeacon() {
  const { status } = useAuth();
  const loc = useLocation();

  useEffect(() => {
    // Only a visitor: a signed-in member is already in the numbers, and a page being read by staff is not traffic.
    if (status !== 'out') return;
    const key = 'luxa.v:' + loc.pathname;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch { return; }
    const q = new URLSearchParams(loc.search);
    void pub('visit', {
      p_path: loc.pathname,
      p_source: sourceOf(document.referrer, location.hostname),
      p_medium: q.get('utm_medium'),
      p_campaign: q.get('utm_campaign') ?? q.get('utm_source'),
    }).catch(() => { /* counting a visit never blocks the page */ });
  }, [status, loc.pathname, loc.search]);

  return null;
}
