import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { isAalGate } from '../auth/api';
import { adminResourceSettings, setResourceControl, type ResourceSettings } from './api';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / 1048576;
  return `${mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
}

export function ResourceControl() {
  const { t } = useSettings();
  useTitle(t('resTitle'));
  const { me } = useAuth();
  const isOwner = !!me?.roles?.includes('owner');
  const [data, setData] = useState<ResourceSettings | null>(null);
  const [quota, setQuota] = useState('500');
  const [note, setNote] = useState('');
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    adminResourceSettings().then((value) => {
      setData(value);
      setQuota(String(value.quota_mb));
    }).catch((error: unknown) => {
      if (isAalGate(error)) setDenied(true);
      else setNote(t('errGeneric'));
    });
  }, [t]);

  useEffect(() => { if (isOwner) load(); }, [isOwner, load]);

  const save = async (key: string, value: string) => {
    setBusy(true);
    setNote('');
    try {
      const updated = await setResourceControl(key, value);
      setData(updated);
      setQuota(String(updated.quota_mb));
      setNote(t('resSaved'));
    } catch (error: unknown) {
      if (isAalGate(error)) setDenied(true);
      else setNote(t('errGeneric'));
    } finally {
      setBusy(false);
    }
  };

  const saveQuota = () => {
    const value = Number(quota);
    if (!Number.isInteger(value) || value < 100 || value > 50000) {
      setNote(t('resQuotaBad'));
      return;
    }
    void save('quota_mb', String(value));
  };

  if (!isOwner) return <p className="card muted">{t('siteOnly')}</p>;
  if (denied) return <p className="card muted">{t('siteNeedAal')}</p>;
  if (!data) return <p className="card muted">{note || t('loading')}</p>;

  const percent = data.quota_bytes > 0 ? Math.round(data.used_bytes / data.quota_bytes * 100) : 0;
  const shownPercent = Math.max(0, Math.min(100, percent));
  const warning = !data.usage_tracked ? t('resTrackingWarning')
    : percent >= 100 ? t('resOverQuota')
      : percent >= 95 ? t('resWarning95')
      : percent >= 85 ? t('resWarning85')
        : percent >= 70 ? t('resWarning70') : '';

  const toggle = (key: 'chat_images_enabled' | 'receipts_enabled', value: boolean) =>
    void save(key, value ? 'true' : 'false');

  return (
    <div className="stack">
      <h1>{t('resTitle')}</h1>
      <p className="muted tiny">{t('resIntro')}</p>
      {note ? <p className="chip warn" role="status">{note}</p> : null}

      <section className="card stack" aria-label={t('resUsage')}>
        <div className="row between wrap">
          <b>{t('resUsage')}</b>
          <strong dir="ltr">{formatBytes(data.used_bytes)} / {formatBytes(data.quota_bytes)}</strong>
        </div>
        <div className="resource-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shownPercent}>
          <span style={{ width: `${shownPercent}%` }} />
        </div>
        <div className="row between muted tiny"><span>{percent}%</span><span>{data.usage_tracked ? t('resEnabled') : t('resDisabled')}</span></div>
        {warning ? <p className="chip warn" role="status">{warning}</p> : null}
        <p className="muted tiny">{t('resUsageDesc')}</p>
      </section>

      <section className="card stack">
        <b>{t('resQuota')}</b>
        <div className="row wrap">
          <input className="input" type="number" min={100} max={50000} step={1} inputMode="numeric" dir="ltr" value={quota} onChange={(event) => setQuota(event.target.value)} aria-label={t('resQuota')} />
          <button type="button" className="btn primary" disabled={busy} onClick={saveQuota}>{t('resSaveQuota')}</button>
        </div>
        <p className="muted tiny">{t('resUsageDesc')}</p>
      </section>

      <section className="card stack">
        <b>{t('resChatImages')}</b>
        <div className="row between wrap">
          <span className="muted tiny">{data.chat_images_enabled ? t('resEnabled') : t('resDisabled')}</span>
          <button type="button" className={data.chat_images_enabled ? 'btn danger' : 'btn primary'} disabled={busy || (!data.usage_tracked && !data.chat_images_enabled)} aria-pressed={data.chat_images_enabled} onClick={() => toggle('chat_images_enabled', !data.chat_images_enabled)}>
            {data.chat_images_enabled ? t('resDisable') : t('resEnable')}
          </button>
        </div>
      </section>

      <section className="card stack">
        <b>{t('resReceipts')}</b>
        <div className="row between wrap">
          <span className="muted tiny">{data.receipts_enabled ? t('resEnabled') : t('resDisabled')}</span>
          <button type="button" className={data.receipts_enabled ? 'btn danger' : 'btn primary'} disabled={busy || (!data.usage_tracked && !data.receipts_enabled)} aria-pressed={data.receipts_enabled} onClick={() => toggle('receipts_enabled', !data.receipts_enabled)}>
            {data.receipts_enabled ? t('resDisable') : t('resEnable')}
          </button>
        </div>
      </section>

      <section className="card stack">
        <b>{t('resFuture')}</b>
        <p className="muted tiny">{t('resNoAutoDelete')}</p>
      </section>
      <div className="panelend" />
    </div>
  );
}
