// Backups from the panel: what the nightly job recorded, and one button that asks for a copy now. The job itself does the
// dump and the checksum; the panel never claims a backup that the job did not take.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { backups, requestBackup, type Backups } from './api';
import { isAalGate } from '../auth/api';

const when = (iso: string | null, lang: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
};

const size = (n: number | null): string => {
  if (n === null || n === undefined) return '';
  if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
  if (n >= 1024) return Math.round(n / 1024) + ' KB';
  return n + ' B';
};

export function BackupsPanel() {
  const { t, lang } = useSettings();
  useTitle(t('bkTitle'));
  const { me } = useAuth();
  const isOwner = (me?.roles ?? []).includes('owner');
  const [data, setData] = useState<Backups | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [denied, setDenied] = useState(false);

  const load = useCallback(() => {
    backups().then(setData).catch((e: unknown) => { if (isAalGate(e)) setDenied(true); else setMsg(t('errGeneric')); });
  }, [t]);
  useEffect(() => { if (isOwner) load(); }, [isOwner, load]);

  const ask = async () => {
    setBusy(true); setMsg('');
    try { await requestBackup(); setMsg(t('bkAsked')); load(); }
    catch { setMsg(t('errGeneric')); }
    finally { setBusy(false); }
  };

  if (!isOwner) return <div className="stack"><h1>{t('bkTitle')}</h1><p>{t('admOnly')}</p></div>;

  return (
    <div className="stack">
      <h1>{t('bkTitle')}</h1>
      <p className="muted tiny">{t('bkIntro')}</p>
      {denied ? <div className="notice error" role="alert"><span>{t('clPanelNeedAal')}</span></div> : null}
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}

      <div className="card stack">
        <div className="row between">
          <b>{t('bkLast')}</b>
          <span className="chip" dir="ltr">{data?.last_ok ? when(data.last_ok, lang) : t('bkNone')}</span>
        </div>
        <span className="muted tiny">{t('bkPending').replace('{n}', String(data?.pending ?? 0))}</span>
        <button type="button" className="btn primary" disabled={busy} onClick={() => void ask()}>{t('bkAsk')}</button>
      </div>

      <div className="card stack">
        <div className="row between">
          <b>{t('bkExpTitle')}</b>
          <span className="chip" dir="ltr">{data?.export.last ? when(data.export.last, lang) : t('bkNone')}</span>
        </div>
        <span className="muted tiny">{t('bkExpIntro').replace('{n}', data?.export.keep_weeks ?? '8')}</span>
        <span className="muted tiny" dir="auto">{lang === 'ar' ? data?.export.schedule_ar : data?.export.schedule_en}</span>
        {data?.export.last ? <span className="muted tiny">{(data.export.last_files ?? 0) + ' ' + t('bkExpFiles') + ' · ' + (data.export.last_rows ?? 0) + ' ' + t('bkRows')}{data.export.last_bytes ? ' · ' + size(data.export.last_bytes) : ''}</span> : null}
        {data?.export.last_status === 'failed' ? <span className="notice error" role="alert">{t('bkExpFailed')}</span> : null}
      </div>

      {data && data.runs.length === 0 ? <p className="muted tiny">{t('bkEmpty')}</p> : null}
      {(data?.runs ?? []).map((r) => (
        <div className="card stack" key={r.id}>
          <div className="row between">
            <b dir="ltr">{r.kind === 'export' ? t('bkExpKind') : r.kind}</b>
            <span className="chip" dir="ltr">{r.status}</span>
          </div>
          <span className="muted tiny">{when(r.at, lang)}{r.bytes ? ' · ' + size(r.bytes) : ''}{r.rows ? ' · ' + r.rows + ' ' + t('bkRows') : ''}</span>
          {r.sha256 ? <span className="muted tiny" dir="ltr">{r.sha256.slice(0, 16)}…</span> : null}
          {r.note ? <span className="muted tiny" dir="auto">{r.note}</span> : null}
        </div>
      ))}
      <div className="panelend" />
    </div>
  );
}
