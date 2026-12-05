// Notification centre: what happened, grouped newest first, mute by type. Server-created only; nothing is typed here.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import * as api from './api';

export function Notifications() {
  const { t, lang } = useSettings();
  useTitle(t('notifTitle'));
  const [d, setD] = useState<api.NotifBox | null>(null);
  const [quiet, setQuiet] = useState<{ from: number | null; to: number | null }>({ from: null, to: null });
  const [prefNote, setPrefNote] = useState('');
  const [err, setErr] = useState(false);
  const [rem, setRem] = useState<api.Reminder | null>(null);
  const [remNote, setRemNote] = useState('');
  const [tab, setTab] = useState<'activity' | 'preferences'>('activity');
  const load = useCallback(() => api.notifList().then((b) => { setD(b); setQuiet({ from: b.prefs.quiet_from, to: b.prefs.quiet_to }); return b; }).catch(() => setErr(true)), []);
  const savePrefs = (from: number | null, to: number | null, group: boolean) => {
    api.setNotifPrefs(from, to, group).then(() => { setPrefNote(t('rmSaved')); return load(); }).catch(() => setPrefNote(t('errGeneric')));
  };
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { api.myReminder().then(setRem).catch(() => setRem(null)); }, []);
  const saveReminder = (hour: number, on: boolean) => {
    api.setReminder(hour, on).then((r) => { setRem({ hour: r.hour, enabled: r.enabled, set: true, sent_today: rem?.sent_today ?? false }); setRemNote(t('rmSaved')); }).catch(() => setRemNote(t('errGeneric')));
  };
  if (err) return <div className="empty"><p>{t('loadFailed')}</p></div>;
  if (!d) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;
  return (
    <div className="stack">
      <div className="row between"><h1>{t('notifTitle')}</h1>{d.unread ? <button type="button" className="btn ghost sm" onClick={() => api.notifRead().then(load)}>{t('notifReadAll')}</button> : null}</div>
      {d.unread ? <p className="muted tiny"><b dir="ltr">{d.unread}</b> {t('notifUnread')}</p> : null}
      {d.held ? <p className="card muted tiny notifheld">{t('notifHeld') + ' (' + d.held + ')'}</p> : null}
      <nav className="section-tabs" aria-label={t('notifTitle')}>
        {(['activity', 'preferences'] as const).map((key) => <button key={key} type="button" className={'section-tab' + (tab === key ? ' active' : '')} aria-pressed={tab === key} onClick={() => setTab(key)}>{t(key === 'activity' ? 'notifTabActivity' : 'notifTabPreferences')}</button>)}
      </nav>
      {tab === 'activity' ? <>{!d.items.length ? <p className="card muted">{t('notifNone')}</p> : (
        <ul className="cmlist">
          {d.items.map((n) => (
            <li key={n.id} className={'cm stack' + (n.read ? '' : ' unread') + (n.held ? ' held' : '')}>
              <Link to={api.notifTarget(n)} onClick={() => { if (!n.read) void api.notifReadGroup(n.ids ?? [n.id]); }}>
                <b className="notifwho" dir="auto">{n.body}</b>{' '}<span>{t('nk' + n.kind)}</span>
              </Link>
              {n.n > 1 ? <span className="muted tiny" dir="ltr">{n.n + ' · ' + t('notifMore')}</span> : null}
              <span className="muted tiny notifdate" dir="ltr">{new Date(n.at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' })}</span>
            </li>
          ))}
        </ul>
      )}
      </> : null}
      {tab === 'preferences' ? <>
      {rem ? (
        <div className="card stack">
          <b>{t('rmTitle')}</b>
          <p className="muted tiny">{t('rmBody')}</p>
          <div className="row wrap">
            {api.REMINDER_HOURS.map((h) => (
              <button key={h} type="button" aria-pressed={rem.hour === h} className={'btn sm' + (rem.hour === h ? ' primary' : ' ghost')} onClick={() => saveReminder(h, true)}>
                <span dir="ltr">{h + ':00'}</span>
              </button>
            ))}
          </div>
          <button type="button" className="btn ghost sm" onClick={() => saveReminder(rem.hour, !rem.enabled)}>{rem.enabled ? t('rmOff') : t('rmOn')}</button>
          {remNote ? <p className="muted tiny" role="status">{remNote}</p> : null}
        </div>
      ) : null}
      <div className="card stack">
        <b>{t('notifQuiet')}</b>
        <p className="muted tiny">{t('notifQuietBody')}</p>
        <div className="row wrap">
          <label className="muted tiny">{t('notifQuietFrom')}
            <select className="input" value={quiet.from ?? ''} onChange={(e) => setQuiet((q) => ({ ...q, from: e.target.value === '' ? null : Number(e.target.value) }))}>
              <option value="">—</option>
              {Array.from({ length: 24 }).map((_, h) => <option key={h} value={h}>{h + ':00'}</option>)}
            </select>
          </label>
          <label className="muted tiny">{t('notifQuietTo')}
            <select className="input" value={quiet.to ?? ''} onChange={(e) => setQuiet((q) => ({ ...q, to: e.target.value === '' ? null : Number(e.target.value) }))}>
              <option value="">—</option>
              {Array.from({ length: 24 }).map((_, h) => <option key={h} value={h}>{h + ':00'}</option>)}
            </select>
          </label>
        </div>
        <div className="row wrap">
          <button type="button" className="btn primary sm" onClick={() => savePrefs(quiet.from, quiet.to, d.prefs.group_same)}>{t('feedSave')}</button>
          <button type="button" className="btn ghost sm" onClick={() => { setQuiet({ from: null, to: null }); savePrefs(null, null, d.prefs.group_same); }}>{t('notifQuietOff')}</button>
        </div>
        {prefNote ? <p className="muted tiny" role="status">{prefNote}</p> : null}
      </div>
      <div className="card stack">
        <b>{t('notifGroup')}</b>
        <p className="muted tiny">{t('notifGroupBody')}</p>
        <button type="button" aria-pressed={d.prefs.group_same} className={'btn sm' + (d.prefs.group_same ? ' primary' : ' ghost')} onClick={() => savePrefs(quiet.from, quiet.to, !d.prefs.group_same)}>{d.prefs.group_same ? t('notifOn') : t('notifOff')}</button>
        {prefNote ? <p className="muted tiny" role="status">{prefNote}</p> : null}
      </div>
      <div className="card stack">
        <b>{t('notifMute')}</b>
        <div className="row wrap">
          {api.MUTABLE.map((k) => {
            const m = d.muted.includes(k);
            return <button key={k} type="button" aria-pressed={m} className={'btn sm' + (m ? ' on' : ' ghost')} onClick={() => api.notifMute(k, !m).then(load)}>{t('mk' + k)}</button>;
          })}
        </div>
      </div>
      </> : null}
      <div className="panelend" />
    </div>
  );
}
