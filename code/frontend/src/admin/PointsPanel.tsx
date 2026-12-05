// Points panel (phase 9): find a member, see his points, level and badges, then gift or take back points and badges.
// Every call is an owner/admin server function behind the second factor; the page only shows what came back.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import type { AdminEvent } from './api';
import { adminEvents, finishEvent, giftBadge, giftPoints, modLookup, pointsState, revokeBadge, revokePoints, saveEvent, setStreakBonus, streakBonus } from './api';
import type { StreakBonus } from './api';
import type { LookupRow } from './moderation';
import { localAt, toLocal } from '../time';
import { BADGES, checkEvent, checkGift, EVENT_KINDS, EVENT_METRICS, MAX_GIFT, MAX_REASON, type EventDraft, type PointsState } from './points';

const emptyDraft = (): EventDraft => ({ kind: 'challenge', title: '', body: '', metric: 'lessons', goal: '2', reward: '100', multiplier: '2', starts: localAt(0), ends: localAt(48) });

export function PointsPanel() {
  const { t } = useSettings();
  useTitle(t('ptPanelTitle'));
  const { me } = useAuth();
  const roles = me?.roles ?? [];
  const can = roles.includes('owner') || roles.includes('admin');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<LookupRow[] | null>(null);
  const [one, setOne] = useState<PointsState | null>(null);
  const [amount, setAmount] = useState('50');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [evs, setEvs] = useState<AdminEvent[] | null>(null);
  const [draft, setDraft] = useState<EventDraft>(emptyDraft);
  const [editing, setEditing] = useState<number | null>(null);
  const [sb, setSb] = useState<StreakBonus | null>(null);
  const [sbIn, setSbIn] = useState({ three: '', seven: '', thirty: '' });

  const loadEvents = () => adminEvents().then((r) => setEvs(Array.isArray(r.items) ? r.items : [])).catch(() => setEvs([]));
  const loadSb = () => streakBonus()
    .then((r) => { setSb(r); setSbIn({ three: String(r.three), seven: String(r.seven), thirty: String(r.thirty) }); })
    .catch(() => setSb(null));
  useEffect(() => { if (can) { void loadEvents(); void loadSb(); } }, [can]);

  const saveSb = async () => {
    setBusy('sb');
    try {
      const r = await setStreakBonus(Number(sbIn.three || 0), Number(sbIn.seven || 0), Number(sbIn.thirty || 0));
      setSb(r);
      setNote(t('saved'));
    } catch { setNote(t('ptRefused')); } finally { setBusy(''); }
  };

  const saveEv = async () => {
    const bad = checkEvent(draft);
    if (bad) { setNote(t(bad)); return; }
    setBusy('event');
    try {
      await saveEvent({
        id: editing, kind: draft.kind, title: draft.title.trim(), body: draft.body.trim(), metric: draft.metric,
        goal: Number(draft.goal), reward: Number(draft.reward), multiplier: Number(draft.multiplier),
        starts: new Date(draft.starts).toISOString(), ends: new Date(draft.ends).toISOString(), active: true,
      });
      setNote(t('saved'));
      setEditing(null);
      setDraft(emptyDraft());
      await loadEvents();
    } catch { setNote(t('ptRefused')); } finally { setBusy(''); }
  };

  const closeEvent = async (id: number) => {
    setBusy('finish' + id);
    try {
      const r = await finishEvent(id);
      setNote(t('evAdminDone').replace('{n}', String(r.winners)));
      await loadEvents();
    } catch { setNote(t('ptRefused')); } finally { setBusy(''); }
  };

  const editEvent = (e: AdminEvent) => {
    setEditing(e.id);
    setDraft({
      kind: e.kind, title: e.title, body: e.body, metric: e.metric, goal: String(e.goal),
      reward: String(e.reward_xp), multiplier: String(e.multiplier),
      starts: toLocal(e.starts_at), ends: toLocal(e.ends_at),
    });
  };

  const open = async (row: LookupRow) => {
    setBusy(row.id);
    try { setOne(await pointsState(row.id)); setNote(''); }
    catch { setNote(t('modNeedAal')); }
    finally { setBusy(''); }
  };

  const search = async () => {
    if (q.trim().length < 2) { setNote(t('modSearchTooShort')); return; }
    setOne(null);
    try { setFound(await modLookup(q.trim())); setNote(''); }
    catch { setFound([]); setNote(t('modNeedAal')); }
  };

  const move = async (kind: 'gift' | 'revoke') => {
    if (!one) return;
    const bad = checkGift(amount, reason);
    if (bad) { setNote(t(bad)); return; }
    setBusy(kind);
    try {
      const r = kind === 'gift' ? await giftPoints(one.id, Number(amount), reason.trim()) : await revokePoints(one.id, Number(amount), reason.trim());
      setOne({ ...one, xp: r.xp, level: r.level });
      setReason('');
      setNote(t('saved'));
    } catch { setNote(t('ptRefused')); } finally { setBusy(''); }
  };

  const badge = async (code: string, give: boolean) => {
    if (!one) return;
    setBusy(code);
    try {
      const r = give ? await giftBadge(one.id, code) : await revokeBadge(one.id, code);
      setOne({ ...one, badges: r.badges });
      setNote(t('saved'));
    } catch { setNote(t('ptRefused')); } finally { setBusy(''); }
  };

  if (!can) return <p className="card muted">{t('ptStaffOnly')}</p>;

  return (
    <div className="stack">
      <h1>{t('ptPanelTitle')}</h1>
      <p className="small-note">{t('ptRule')}</p>
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}

      <div className="card stack">
        <b>{t('modSearchTitle')}</b>
        <div className="row">
          <input className="input" value={q} placeholder={t('modSearchPh')} aria-label={t('modSearchPh')} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="btn primary" onClick={() => void search()}>{t('ptFind')}</button>
        </div>
        {found === null ? null : found.length === 0 ? <p className="muted tiny">{t('ptNoMember')}</p> : (
          <ul className="plain stack">
            {found.map((r) => (
              <li key={r.id} className="row between">
                <span className="nameline"><b>{r.display_name ?? r.username}</b><span className="muted tiny" dir="ltr">{'@' + r.username}</span></span>
                <button type="button" className="btn ghost sm" disabled={busy === r.id} onClick={() => void open(r)}>{t('ptOpen')}</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {one ? (
        <>
          <div className="card stack">
            <div className="row between"><b>{one.name ?? one.username}</b><span className="muted tiny" dir="ltr">{'@' + (one.username ?? '')}</span></div>
            <div className="row between"><span className="muted tiny">{t('ptXp')}</span><b dir="ltr">{one.xp}</b></div>
            <div className="row between"><span className="muted tiny">{t('ptLevel')}</span><b dir="ltr">{one.level}</b></div>
            <div className="row between"><span className="muted tiny">{t('ptStreak')}</span><b dir="ltr">{one.streak}</b></div>
          </div>

          <div className="card stack">
            <b>{t('ptMove')}</b>
            <div className="row">
              <input className="input" inputMode="numeric" value={amount} aria-label={t('ptAmount')} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} />
              <span className="muted tiny">{t('ptAmountHint').replace('{n}', String(MAX_GIFT))}</span>
            </div>
            <input className="input" value={reason} maxLength={MAX_REASON} placeholder={t('ptReasonPh')} aria-label={t('ptReasonPh')} onChange={(e) => setReason(e.target.value)} />
            <div className="row wrap">
              <button type="button" className="btn primary" disabled={busy === 'gift'} onClick={() => void move('gift')}>{t('ptGift')}</button>
              <button type="button" className="btn danger" disabled={busy === 'revoke'} onClick={() => void move('revoke')}>{t('ptRevoke')}</button>
            </div>
          </div>

          <div className="card stack">
            <b>{t('ptBadges')}</b>
            <ul className="plain stack">
              {BADGES.map((code) => {
                const has = one.badges.includes(code);
                return (
                  <li key={code} className="row between">
                    <span className={has ? 'chip' : 'muted tiny'}>{t('bd_' + code)}</span>
                    <button type="button" className={has ? 'btn ghost sm' : 'btn sm'} disabled={busy === code} onClick={() => void badge(code, !has)}>
                      {has ? t('ptTakeBadge') : t('ptGiveBadge')}
                    </button>
                  </li>
                );
              })}
            </ul>
            {one.badges.filter((b) => !(BADGES as readonly string[]).includes(b)).length ? (
              <p className="muted tiny">{t('ptOtherBadges') + ': '}<span dir="ltr">{one.badges.filter((b) => !(BADGES as readonly string[]).includes(b)).join(', ')}</span></p>
            ) : null}
          </div>
        </>
      ) : null}

      <div className="card stack">
        <div className="row between"><b>{t('sbTitle')}</b></div>
        <p className="small-note">{t('sbRule')}</p>
        <div className="row wrap">
          {(['three', 'seven', 'thirty'] as const).map((k) => (
            <label key={k} className="stack">
              <span className="muted tiny">{t('sb' + k.charAt(0).toUpperCase() + k.slice(1))}</span>
              <input className="input" inputMode="numeric" value={sbIn[k]} aria-label={t('sb' + k.charAt(0).toUpperCase() + k.slice(1))}
                onChange={(e) => setSbIn({ ...sbIn, [k]: e.target.value.replace(/[^0-9]/g, '').slice(0, 4) })} />
            </label>
          ))}
        </div>
        <button type="button" className="btn primary" disabled={busy === 'sb' || !sb} onClick={() => void saveSb()}>{t('sbSave')}</button>
      </div>

      <div className="card stack">
        <div className="row between"><b>{t('evAdminTitle')}</b><span className="muted tiny">{t('evAdminRule')}</span></div>
        <div className="row wrap">
          <select className="input" aria-label={t('evAdminKind')} value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>
            {EVENT_KINDS.map((k) => <option key={k} value={k}>{t('evKind_' + k)}</option>)}
          </select>
          <select className="input" aria-label={t('evAdminMetric')} value={draft.metric} onChange={(e) => setDraft({ ...draft, metric: e.target.value })}>
            {EVENT_METRICS.map((m) => <option key={m} value={m}>{t('evMetric_' + m)}</option>)}
          </select>
        </div>
        <input className="input" value={draft.title} maxLength={120} placeholder={t('evAdminTitle2')} aria-label={t('evAdminTitle2')} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        <input className="input" value={draft.body} maxLength={400} placeholder={t('evAdminBody')} aria-label={t('evAdminBody')} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
        <div className="row wrap">
          <label className="muted tiny">{t('evAdminGoal')}<input className="input" inputMode="numeric" value={draft.goal} aria-label={t('evAdminGoal')} onChange={(e) => setDraft({ ...draft, goal: e.target.value.replace(/[^0-9]/g, '').slice(0, 7) })} /></label>
          <label className="muted tiny">{t('evAdminReward')}<input className="input" inputMode="numeric" value={draft.reward} aria-label={t('evAdminReward')} onChange={(e) => setDraft({ ...draft, reward: e.target.value.replace(/[^0-9]/g, '').slice(0, 4) })} /></label>
          <label className="muted tiny">{t('evAdminMult')}<input className="input" inputMode="numeric" value={draft.multiplier} aria-label={t('evAdminMult')} onChange={(e) => setDraft({ ...draft, multiplier: e.target.value.replace(/[^0-9]/g, '').slice(0, 1) })} /></label>
        </div>
        <div className="row wrap">
          <label className="muted tiny">{t('evAdminStart')}<input className="input" type="datetime-local" value={draft.starts} aria-label={t('evAdminStart')} onChange={(e) => setDraft({ ...draft, starts: e.target.value })} /></label>
          <label className="muted tiny">{t('evAdminEnd')}<input className="input" type="datetime-local" value={draft.ends} aria-label={t('evAdminEnd')} onChange={(e) => setDraft({ ...draft, ends: e.target.value })} /></label>
        </div>
        <div className="row wrap">
          <button type="button" className="btn primary" disabled={busy === 'event'} onClick={() => void saveEv()}>{editing ? t('evAdminSave') : t('evAdminOpen')}</button>
          {editing ? <button type="button" className="btn ghost" onClick={() => { setEditing(null); setDraft(emptyDraft()); }}>{t('evAdminNew')}</button> : null}
        </div>
      </div>

      <div className="card stack">
        <b>{t('evAdminList')}</b>
        {evs === null ? <div className="skeleton" /> : !evs.length ? <p className="muted tiny">{t('evAdminNone')}</p> : (
          <ul className="plain stack">
            {evs.map((e) => (
              <li key={e.id} className="stack">
                <div className="row between">
                  <span className="nameline"><b>{e.title}</b><span className="chip">{t('evKind_' + e.kind)}</span></span>
                  <span className="muted tiny">{e.finished ? t('evAdminOver') : e.running ? t('evAdminRunning') : t('evAdminSoon')}</span>
                </div>
                <div className="row between"><span className="muted tiny">{t('evAdminGoal')}</span><b dir="ltr">{e.goal}</b></div>
                <div className="row between"><span className="muted tiny">{t('evAdminClaims')}</span><b dir="ltr">{e.claimed}</b></div>
                <div className="row between"><span className="muted tiny">{t('evAdminTotal')}</span><b dir="ltr">{e.joined}</b></div>
                <div className="row wrap">
                  {!e.finished ? <button type="button" className="btn ghost sm" disabled={busy === 'finish' + e.id} onClick={() => void closeEvent(e.id)}>{t('evAdminFinish')}</button> : null}
                  <button type="button" className="btn ghost sm" onClick={() => editEvent(e)}>{t('ptOpen')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="panelend" />
    </div>
  );
}
