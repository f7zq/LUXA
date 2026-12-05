// The panel's security page: banned addresses, the notification test, the language-warning counters, and the full log of
// every change the panel made. The server decides all of it (owner or admin, second factor, one log row per change); this
// page only sends the decision and shows what came back.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { addIpBan, adminLog, ipBans, notifyTest, removeIpBan, warnCounts, type IpBan, type LogEntry, type WarnCounts } from './api';
import { isAalGate } from '../auth/api';

const when = (iso: string | null, lang: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' }).format(d);
};

export function Security() {
  const { t, lang } = useSettings();
  useTitle(t('secTitle'));
  const { me } = useAuth();
  const staff = (me?.roles ?? []).some((r) => r === 'owner' || r === 'admin');
  const [bans, setBans] = useState<IpBan[] | null>(null);
  const [log, setLog] = useState<LogEntry[] | null>(null);
  const [warns, setWarns] = useState<WarnCounts | null>(null);
  const [ip, setIp] = useState('');
  const [note, setNote] = useState('');
  const [days, setDays] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [denied, setDenied] = useState(false);

  const load = useCallback(() => {
    Promise.all([ipBans(), adminLog(60), warnCounts()])
      .then(([b, l, w]) => { setBans(Array.isArray(b) ? b : []); setLog(Array.isArray(l) ? l : []); setWarns(w); })
      .catch((e: unknown) => { if (isAalGate(e)) setDenied(true); else setMsg(t('errGeneric')); });
  }, [t]);
  useEffect(() => { if (staff) load(); }, [staff, load]);

  const ban = async () => {
    const d = days.trim() ? Number(days) : null;
    if (!ip.trim()) return;
    if (d !== null && (!Number.isFinite(d) || d < 1 || d > 3650)) { setMsg(t('secBadDays')); return; }
    setBusy('add'); setMsg('');
    try { await addIpBan(ip.trim(), note.trim(), d); setIp(''); setNote(''); setDays(''); setMsg(t('secBanned')); load(); }
    catch { setMsg(t('errGeneric')); }
    finally { setBusy(''); }
  };

  const unban = async (b: IpBan) => {
    setBusy(b.ip); setMsg('');
    try { await removeIpBan(b.ip); setMsg(t('secUnbanned')); load(); }
    catch { setMsg(t('errGeneric')); }
    finally { setBusy(''); }
  };

  const test = async () => {
    setBusy('test'); setMsg('');
    try { const n = await notifyTest(null); setMsg(t('secTestOk').replace('{n}', String(n))); }
    catch { setMsg(t('errGeneric')); }
    finally { setBusy(''); }
  };

  if (!staff) return <div className="stack"><h1>{t('secTitle')}</h1><p>{t('admOnly')}</p></div>;

  return (
    <div className="stack">
      <h1>{t('secTitle')}</h1>
      <p className="muted tiny">{t('secIntro')}</p>
      {denied ? <div className="notice error" role="alert"><span>{t('clPanelNeedAal')}</span></div> : null}
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}

      <div className="card stack">
        <b>{t('secBans')}</b>
        <div className="stack">
          <input className="input" dir="ltr" value={ip} onChange={(e) => setIp(e.target.value)} placeholder={t('secIp')} aria-label={t('secIp')} />
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('secNote')} aria-label={t('secNote')} maxLength={200} />
          <input className="input" dir="ltr" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} placeholder={t('secDays')} aria-label={t('secDays')} />
          <button type="button" className="btn primary" disabled={busy === 'add' || !ip.trim()} onClick={() => void ban()}>{t('secAdd')}</button>
        </div>
        <p className="muted tiny">{t('secPrefix')}</p>
        {bans && bans.length === 0 ? <p className="muted tiny">{t('secEmpty')}</p> : null}
        {(bans ?? []).map((b) => (
          <div className="row between" key={b.ip}>
            <span dir="ltr" className="nowrap">{b.ip}</span>
            <span className="muted tiny">{b.note ?? ''} {b.expires ? '· ' + when(b.expires, lang) : '· ' + t('secForever')}</span>
            <button type="button" className="btn ghost sm" disabled={busy === b.ip} onClick={() => void unban(b)}>{t('secRemove')}</button>
          </div>
        ))}
      </div>

      <div className="card stack">
        <b>{t('secTest')}</b>
        <p className="muted tiny">{t('secTestBody')}</p>
        <button type="button" className="btn" disabled={busy === 'test'} onClick={() => void test()}>{t('secTestGo')}</button>
      </div>

      <div className="card stack">
        <b>{t('secWarns')}</b>
        <p className="muted tiny">{t('secWarnLimit').replace('{n}', String(warns?.limit ?? 1000))}</p>
        {warns && warns.rows.length === 0 ? <p className="muted tiny">{t('secEmpty')}</p> : null}
        {(warns?.rows ?? []).map((w) => (
          <div className="row between" key={w.user}><span>{w.user}</span><span className="chip" dir="ltr">{w.n}</span></div>
        ))}
      </div>

      <div className="card stack">
        <b>{t('secLog')}</b>
        {log && log.length === 0 ? <p className="muted tiny">{t('secLogEmpty')}</p> : null}
        {(log ?? []).map((l, i) => (
          <div className="stack" key={i}>
            <div className="row between">
              <span dir="ltr" className="nowrap">{l.action}</span>
              <span className="muted tiny nowrap">{when(l.at, lang)}</span>
            </div>
            <span className="muted tiny" dir="auto">{l.actor}{l.target ? ' · ' + l.target : ''}{l.detail ? ' · ' + l.detail : ''}</span>
          </div>
        ))}
      </div>
      <div className="panelend" />
    </div>
  );
}
