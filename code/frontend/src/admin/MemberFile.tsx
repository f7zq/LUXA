// Two staff views on the supervision page (phase 8): members who have been away, and one member's file. Read only;
// the server decides who may ask (staff at aal2) and what the answer holds. No email, phone or device hash is in it.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { supInactive, supMemberFile, type Idle, type MemberFile } from './api';

const day = (iso: string | null, lang: string) => (iso ? new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const WINDOWS = [7, 14, 30, 60, 90];

export function MemberFiles() {
  const { t, lang } = useSettings();
  const [days, setDays] = useState(14);
  const [idle, setIdle] = useState<Idle[] | null>(null);
  const [name, setName] = useState('');
  const [file, setFile] = useState<MemberFile | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { let live = true; supInactive(days).then((r) => { if (live) setIdle(r.items); }).catch(() => { if (live) setIdle([]); }); return () => { live = false; }; }, [days]);
  const open = (u: string) => { setMsg(''); supMemberFile(u).then(setFile).catch(() => { setFile(null); setMsg(t('errGeneric')); }); };
  return (
    <>
      <div className="card stack">
        <div className="row between wrap">
          <b>{t('mfTitle')}</b>
          <label className="row" htmlFor="mf-days"><span className="muted tiny">{t('mfDays')}</span>
            <select id="mf-days" className="input" dir="ltr" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {WINDOWS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
        </div>
        {idle === null ? <div className="skeleton" /> : !idle.length ? <p className="muted tiny">{t('mfNone')}</p> : idle.map((m) => (
          <div key={m.username} className="row between wrap">
            <span className="stack"><b>{m.name}</b><span className="muted tiny" dir="ltr">{'@' + m.username}</span></span>
            <span className="row wrap">
              <span className="chip">{t('mfIdle').replace('{d}', String(m.days_idle))}</span>
              <button type="button" className="btn ghost sm" onClick={() => { setName(m.username); open(m.username); }}>{t('mfOpen')}</button>
            </span>
          </div>
        ))}
      </div>
      <div className="card stack">
        <b>{t('mfFileTitle')}</b>
        <div className="row">
          <input className="input" dir="ltr" value={name} placeholder={t('mfName')} aria-label={t('mfName')} onChange={(e) => setName(e.target.value)} />
          <button type="button" className="btn primary" disabled={!name.trim()} onClick={() => open(name.trim())}>{t('mfGo')}</button>
        </div>
        {msg ? <p className="muted tiny" role="status">{msg}</p> : null}
        {file ? (
          <div className="stack">
            <div className="row between wrap">
              <span className="stack"><b>{file.member.name}</b><span className="muted tiny" dir="ltr">{'@' + file.member.username}</span></span>
              <span className="chip" dir="ltr">{file.trust.points + ' · ' + file.trust.level}</span>
            </div>
            <div className="row between"><span className="muted tiny">{t('mfJoined')}</span><span>{day(file.joined, lang)}</span></div>
            <div className="row between"><span className="muted tiny">{t('mfLast')}</span><span>{file.last_active ? day(file.last_active, lang) + ' · ' + t('mfIdle').replace('{d}', String(file.days_idle)) : t('mfNever')}</span></div>
            <div className="row between"><span className="muted tiny">{t('supStanding')}</span><span dir="ltr">{file.standing.warnings + ' / ' + (file.standing.banned_at ? t('modFilterClosed') : file.standing.suspended ? t('modSuspend') : 'OK')}</span></div>
            <div className="row between"><span className="muted tiny">{t('supCounts')}</span><span dir="ltr">{file.posts + ' / ' + file.comments}</span></div>
            <div className="row between"><span className="muted tiny">{t('mfReportsAgainst')}</span><span dir="ltr">{file.reports_against.total + ' (' + file.reports_against.open + ')'}</span></div>
            <div className="row between"><span className="muted tiny">{t('mfReportsFiled')}</span><span dir="ltr">{file.reports_filed}</span></div>
            <div className="row between"><span className="muted tiny">{t('mfAppeals')}</span><span dir="ltr">{file.appeals_open}</span></div>
            <div className="row between"><span className="muted tiny">{t('mfLangWarn')}</span><span dir="ltr">{file.language_warnings}</span></div>
            <div className="row between"><span className="muted tiny">{t('mfDevices')}</span><span dir="ltr">{file.devices}</span></div>
            {file.roles.length ? <p className="small-note">{t('mfRoleStaff')}</p> : null}
            <b>{t('mfActions')}</b>
            {!file.recent_actions.length ? <p className="muted tiny">{t('mfNoActions')}</p> : file.recent_actions.map((a, i) => (
              <div key={i} className="stack">
                <div className="row between"><span className="chip">{t('mfAct_' + a.action)}{a.days ? ' · ' + a.days : ''}</span><span className="muted tiny">{day(a.at, lang)}</span></div>
                {a.reason ? <p className="tiny" dir="auto">{a.reason}</p> : null}
                {a.by ? <p className="muted tiny">{t('mfBy') + ' ' + a.by.name}</p> : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}
