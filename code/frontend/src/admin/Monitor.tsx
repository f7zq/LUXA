// The twelve monitoring bots, as the owner sees them (phase 12E). The page never computes a check: it asks for the
// report the runs wrote, shows how old the last run is, and offers one button to run the checks now. A monitor that
// stopped shows up here as a stale timestamp, not as a green light.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { monitorReport, monitorRun, purgeExpired, type MonitorReport } from './api';

const SEV = ['critical', 'warn', 'info'] as const;

// How old the last run is, worked out when the report arrives rather than while rendering.
const ageText = (iso: string | null, t: (k: string) => string): string => {
  if (!iso) return '';
  const h = (Date.now() - new Date(iso).getTime()) / 3600000;
  if (!Number.isFinite(h) || h < 0) return '';
  return h < 1 ? t('monAgeMin').replace('{n}', String(Math.round(h * 60))) : t('monAgeHour').replace('{n}', String(Math.round(h)));
};

export function Monitor() {
  const { t, lang } = useSettings();
  const { me } = useAuth();
  const staff = (me?.roles ?? []).some((r) => r === 'owner' || r === 'admin');
  useTitle(t('monTitle'));
  const [days, setDays] = useState(1);
  const [rep, setRep] = useState<MonitorReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [aged, setAged] = useState('');
  const [purged, setPurged] = useState('');

  const load = useCallback((d: number) => {
    if (!staff) return;
    monitorReport(d).then((r) => { setRep(r); setAged(ageText(r.last_run, t)); }).catch(() => setNote(t('errGeneric')));
  }, [staff, t]);
  useEffect(() => { load(days); }, [days, load]);

  const runNow = async () => {
    setBusy(true); setNote('');
    try {
      const r = await monitorRun();
      setNote(t('monRan').replace('{n}', String(r.findings)));
      load(days);
    } catch { setNote(t('errGeneric')); } finally { setBusy(false); }
  };

  const purge = async () => {
    setBusy(true);
    setPurged('');
    try {
      const r = await purgeExpired();
      const total = Object.entries(r).filter(([k]) => k !== 'retention_days' && k !== 'at').reduce((n, [, v]) => n + (typeof v === 'number' ? v : 0), 0);
      setPurged(t('monPurged').replace('{n}', String(total)));
    } catch { setNote(t('errGeneric')); } finally { setBusy(false); }
  };

  const when = (iso: string | null) => {
    if (!iso) return t('monNever');
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return t('monNever');
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
  };

  if (!staff) return <div className="stack"><h1>{t('monTitle')}</h1><p>{t('monOnly')}</p></div>;

  return (
    <div className="stack">
      <h1>{t('monTitle')}</h1>
      <p className="muted">{t('monBody')}</p>
      <div className="card">
        <div className="row between">
          <span>{t('monLastRun')}: <b>{when(rep?.last_run ?? null)}</b> {aged}</span>
          <button className="btn primary" type="button" disabled={busy} onClick={() => void runNow()}>{busy ? t('monRunning') : t('monRun')}</button>
        </div>
        <div className="seg" role="group" aria-label={t('monRange')}>
          <button type="button" aria-pressed={days === 1} onClick={() => setDays(1)}>{t('monToday')}</button>
          <button type="button" aria-pressed={days === 7} onClick={() => setDays(7)}>{t('monWeek')}</button>
        </div>
        <p className="small-note">
          {SEV.map((s) => `${t('mon_' + s)}: ${rep ? rep[s] : 0}`).join(' · ')}
        </p>
        {note && <p className="small-note" role="status">{note}</p>}
      </div>
      {rep && rep.findings.length === 0 && <div className="card"><p>{t('monNone')}</p></div>}
      {rep && rep.findings.map((f, i) => (
        <div className="card" key={`${f.at}-${i}`}>
          <div className="row between">
            <span className={'chip sev-' + f.severity}>{t('mon_' + f.severity)}</span>
            <bdi className="small-note">{when(f.at)}</bdi>
          </div>
          <p>{f.line}</p>
          <p className="faint small-note" dir="ltr">{f.check}</p>
        </div>
      ))}
      <div className="card stack">
        <b>{t('monPurge')}</b>
        <p className="muted tiny">{t('monPurgeBody')}</p>
        <div className="row wrap">
          <button className="btn ghost sm" type="button" disabled={busy} onClick={() => void purge()}>{t('monPurgeBtn')}</button>
          {purged ? <span className="faint small-note" role="status">{purged}</span> : null}
        </div>
      </div>
      {rep && rep.runs.length > 0 && (
        <div className="card">
          <h3>{t('monRuns')}</h3>
          {rep.runs.slice(0, 10).map((r) => (
            <p className="small-note" key={r.id}>
              <bdi>{when(r.started)}</bdi> · {t('monFound').replace('{n}', String(r.findings))}{r.failed ? ' · ' + t('monFailed').replace('{c}', r.failed) : ''}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
