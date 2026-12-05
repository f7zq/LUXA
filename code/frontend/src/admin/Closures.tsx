// Closed accounts and their retention window (owner's decision, 4 Dec 12:23 AM): the data stays 30 days after closing,
// then it is erased. The owner sees who closed an account, how long is left, and can restore it inside the window or
// erase it early. The server does all of it; this page sends the decision and shows what came back.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { adminClosures, adminPurgeAccount, adminRestoreAccount, type ClosedAccount } from './api';
import { isAalGate } from '../auth/api';

const day = (iso: string, lang: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' }).format(d);
};

export function Closures() {
  const { t, lang } = useSettings();
  useTitle(t('clPanelTitle'));
  const { me } = useAuth();
  const isOwner = (me?.roles ?? []).includes('owner');
  const [rows, setRows] = useState<ClosedAccount[] | null>(null);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [denied, setDenied] = useState(false);

  const load = useCallback(() => {
    adminClosures().then((r) => setRows(Array.isArray(r) ? r : [])).catch((e: unknown) => { if (isAalGate(e)) setDenied(true); else setNote(t('errGeneric')); });
  }, [t]);
  useEffect(() => { if (isOwner) load(); }, [isOwner, load]);

  const restore = async (r: ClosedAccount) => {
    setBusy(r.user); setNote('');
    try { await adminRestoreAccount(r.user); setNote(t('clPanelRestored').replace('{name}', r.name ?? r.username ?? '')); load(); }
    catch { setNote(t('errGeneric')); }
    finally { setBusy(''); }
  };

  const erase = async (r: ClosedAccount) => {
    if (!window.confirm(t('clPanelEraseQ').replace('{name}', r.name ?? r.username ?? ''))) return;
    setBusy(r.user); setNote('');
    try { await adminPurgeAccount(r.user); setNote(t('clPanelErased')); load(); }
    catch { setNote(t('errGeneric')); }
    finally { setBusy(''); }
  };

  if (!isOwner) return <div className="stack"><h1>{t('clPanelTitle')}</h1><p>{t('clPanelOnly')}</p></div>;

  return (
    <div className="stack">
      <h1>{t('clPanelTitle')}</h1>
      <p className="muted tiny">{t('clPanelIntro')}</p>
      {denied ? <div className="notice error" role="alert"><span>{t('clPanelNeedAal')}</span></div> : null}
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}
      {rows && rows.length === 0 ? <p className="muted tiny">{t('clPanelEmpty')}</p> : null}
      {(rows ?? []).map((r) => (
        <div className="card stack" key={r.user}>
          <div className="row between">
            <b>{r.name ?? r.username ?? ''}</b>
            <span className="chip">{t(r.purged ? 'clPanelPurged' : 'clPanelWaiting')}</span>
          </div>
          <span className="muted tiny">
            {r.username ? <span dir="ltr">@{r.username}</span> : null}
            {r.username ? ' · ' : null}
            {t('clPanelClosedAt').replace('{date}', day(r.requested_at, lang))}
          </span>
          {r.purged ? null : (
            <>
              <span className="muted tiny">{t('clPanelLeft').replace('{days}', String(Math.round(r.days_left))).replace('{date}', day(r.purge_after, lang))}</span>
              <div className="row">
                <button type="button" className="btn primary" disabled={busy === r.user} onClick={() => void restore(r)}>{t('clPanelRestore')}</button>
                <button type="button" className="btn ghost" disabled={busy === r.user} onClick={() => void erase(r)}>{t('clPanelErase')}</button>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
