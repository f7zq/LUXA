// Events and the streak freeze (phase 9). The owner writes an event window and the server computes every number from
// what members already did; the freeze is a paid day the owner grants here, and the streak calculation honours it.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { adminEvents, finishEvent, freezeGrant, freezeList, saveEvent, type AdminEvent, type FreezeRow } from './api';

const KINDS = ['double_xp', 'challenge', 'marathon', 'season', 'race', 'mission'];
const METRICS = ['xp', 'lessons', 'units'];
const short = (iso: string, lang: string) => new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' });
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function EventsAdmin() {
  const { t, lang } = useSettings();
  const { me } = useAuth();
  useTitle(t('evAdmTitle'));
  const [items, setItems] = useState<AdminEvent[] | null>(null);
  const [freezes, setFreezes] = useState<FreezeRow[] | null>(null);
  const [msg, setMsg] = useState('');
  const [kind, setKind] = useState('double_xp');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [metric, setMetric] = useState('xp');
  const [goal, setGoal] = useState('0');
  const [reward, setReward] = useState('0');
  const [mult, setMult] = useState('2');
  const [start, setStart] = useState(() => local(new Date()));
  const [end, setEnd] = useState(() => local(new Date(Date.now() + 86400000)));
  const [fName, setFName] = useState('');
  const [fDay, setFDay] = useState(() => local(new Date(Date.now() - 86400000)).slice(0, 10));

  const load = useCallback(() => {
    adminEvents().then((r) => setItems(r.items)).catch(() => setItems([]));
    freezeList().then(setFreezes).catch(() => setFreezes([]));
  }, []);
  useEffect(() => { void load(); }, [load]);

  const roles = me?.roles ?? [];
  const staff = roles.some((r) => r === 'owner' || r === 'admin');
  if (!staff) return <div className="stack"><h1>{t('evAdmTitle')}</h1><p className="muted">{t('admOnly')}</p></div>;

  const save = async () => {
    try {
      await saveEvent({ id: null, kind, title: title.trim(), body: body.trim(), metric, goal: Number(goal) || 0, reward: Number(reward) || 0, multiplier: Number(mult) || 2, starts: new Date(start).toISOString(), ends: new Date(end).toISOString(), active: true });
      setMsg(t('cmAdmDone')); setTitle(''); setBody(''); await load();
    } catch { setMsg(t('errGeneric')); }
  };
  const finish = async (id: number) => {
    try { await finishEvent(id); setMsg(t('cmAdmDone')); await load(); } catch { setMsg(t('errGeneric')); }
  };
  const grant = async () => {
    if (!fName.trim()) return;
    try { await freezeGrant(fName.trim(), fDay || null); setMsg(t('cmAdmDone')); setFName(''); await load(); } catch (e) {
      setMsg(String((e as Error)?.message ?? '').includes('unknown member') ? t('cmAdmBadName') : t('errGeneric'));
    }
  };

  return (
    <div className="stack">
      <h1>{t('evAdmTitle')}</h1>
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}

      <div className="card stack">
        <b>{t('evAdmNew')}</b>
        <label className="muted tiny">{t('evAdmKind')}</label>
        <select className="input" value={kind} aria-label={t('evAdmKind')} onChange={(e) => setKind(e.target.value)}>
          {KINDS.map((k) => <option key={k} value={k}>{t('evKind_' + k)}</option>)}
        </select>
        <input className="input" value={title} placeholder={t('evAdmName')} aria-label={t('evAdmName')} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="input" rows={2} value={body} placeholder={t('evAdmBody')} aria-label={t('evAdmBody')} onChange={(e) => setBody(e.target.value)} />
        <label className="muted tiny">{t('evAdmMetric')}</label>
        <select className="input" value={metric} aria-label={t('evAdmMetric')} onChange={(e) => setMetric(e.target.value)}>
          {METRICS.map((m) => <option key={m} value={m}>{t('evMetric_' + m)}</option>)}
        </select>
        <div className="row">
          <input className="input" inputMode="numeric" value={goal} placeholder={t('evAdmGoal')} aria-label={t('evAdmGoal')} onChange={(e) => setGoal(e.target.value)} />
          <input className="input" inputMode="numeric" value={reward} placeholder={t('evAdmReward')} aria-label={t('evAdmReward')} onChange={(e) => setReward(e.target.value)} />
          <input className="input" inputMode="numeric" value={mult} placeholder={t('evAdmMult')} aria-label={t('evAdmMult')} onChange={(e) => setMult(e.target.value)} />
        </div>
        <label className="muted tiny">{t('evAdmStart')}</label>
        <input className="input" type="datetime-local" value={start} aria-label={t('evAdmStart')} onChange={(e) => setStart(e.target.value)} />
        <label className="muted tiny">{t('evAdmEnd')}</label>
        <input className="input" type="datetime-local" value={end} aria-label={t('evAdmEnd')} onChange={(e) => setEnd(e.target.value)} />
        <button type="button" className="btn primary" disabled={title.trim().length < 2} onClick={() => void save()}>{t('evAdmSave')}</button>
      </div>

      <div className="card stack">
        <b>{t('evAdmList')}</b>
        {items === null ? <div className="skeleton" /> : null}
        {items && !items.length ? <p className="muted tiny">{t('evAdmNone')}</p> : null}
        {(items ?? []).map((e) => (
          <div key={e.id} className="story">
            <div className="row between">
              <span className="row"><span className="chip">{t('evKind_' + e.kind)}</span><b>{e.title}</b></span>
              <span className="muted tiny" dir="ltr">{short(e.starts_at, lang) + ' → ' + short(e.ends_at, lang)}</span>
            </div>
            <span className="muted tiny">{e.metric + ' · ' + e.goal + ' · ' + e.joined + ' ' + t('evAdmJoined') + ' · ' + e.claimed + ' ' + t('evAdmClaimed')}</span>
            {e.finished ? <span className="chip">{t('evHall')}</span> : e.running ? <button type="button" className="btn ghost sm" onClick={() => void finish(e.id)}>{t('evAdmFinish')}</button> : null}
          </div>
        ))}
      </div>

      <div className="card stack">
        <b>{t('evAdmFreeze')}</b>
        <input className="input" value={fName} placeholder={t('evAdmFreezeName')} aria-label={t('evAdmFreezeName')} onChange={(e) => setFName(e.target.value)} />
        <label className="muted tiny">{t('evAdmFreezeDay')}</label>
        <input className="input" type="date" value={fDay} aria-label={t('evAdmFreezeDay')} onChange={(e) => setFDay(e.target.value)} />
        <button type="button" className="btn primary" disabled={!fName.trim()} onClick={() => void grant()}>{t('evAdmFreezeGo')}</button>
        <b className="muted tiny">{t('evAdmFreezeList')}</b>
        {freezes && !freezes.length ? <p className="muted tiny">{t('evAdmFreezeNone')}</p> : null}
        {(freezes ?? []).map((f, i) => (
          <div key={i} className="row between"><span>{f.member.name}</span><span className="muted tiny" dir="ltr">{f.day}</span></div>
        ))}
      </div>
      <div className="panelend" />
    </div>
  );
}
