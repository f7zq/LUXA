// A closed account (the owner's retention decision, 4 Dec 12:23 AM): the site stops for it, the data stays for the
// retention window and is erased after it. This screen says exactly that, and the owner can restore it inside the
// window. The server decides; this page only shows what came back.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useAuth } from '../auth/AuthProvider';
import { closureInfo, type ClosureInfo } from './api';

export function AccountClosed() {
  const { t, lang } = useSettings();
  const { logout } = useAuth();
  const [info, setInfo] = useState<ClosureInfo | null>(null);

  useEffect(() => {
    let alive = true;
    closureInfo().then((r) => { if (alive) setInfo(r); }).catch(() => { if (alive) setInfo(null); });
    return () => { alive = false; };
  }, []);

  const until = info?.purge_after
    ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'long' }).format(new Date(info.purge_after))
    : '';

  return (
    <div className="lockwrap">
      <div className="lockcard card stack">
        <span className="lockmark" aria-hidden="true">L</span>
        <h1>{t('clTitle')}</h1>
        <p>{t('clBody').replace('{days}', String(info?.days ?? 30))}</p>
        {until ? <p className="muted tiny">{t('clUntil').replace('{date}', until)}</p> : null}
        <p className="muted tiny">{t('clRestore')}</p>
        <button type="button" className="btn ghost" onClick={() => void logout()}>{t('kdSignOut')}</button>
      </div>
    </div>
  );
}
