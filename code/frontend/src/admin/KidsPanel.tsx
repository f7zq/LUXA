// Kids signup notice (owner's decision, relayed 4 Dec 12:35 AM and 12:36 AM): when a kids account registers, the
// owner sees it here with Approve and Cancel. Approve activates the kids package, lifts the lock, and records the
// child's system: one with games, or one without games. Cancel closes the notice and changes nothing on the account.
// The server does all of it; this page only sends the decision and shows what came back.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { formatEgp, monthsLabel } from '../pay/format';
import { adminPlans, kidsApprove, kidsCancel, kidsSetGames, kidsSignups, type AdminPlan, type KidsSignup } from './api';
import { isAalGate } from '../auth/api';

const when = (iso: string, lang: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
};

export function KidsPanel() {
  const { t, lang } = useSettings();
  useTitle(t('kdPanelTitle'));
  const { me } = useAuth();
  const roles = me?.roles ?? [];
  const isOwner = roles.includes('owner');
  const canSee = isOwner || roles.includes('admin');
  const [rows, setRows] = useState<KidsSignup[] | null>(null);
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [pick, setPick] = useState<Record<number, string>>({});
  const [games, setGames] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(0);
  const [note, setNote] = useState('');
  const [denied, setDenied] = useState(false);

  const load = useCallback(() => {
    kidsSignups().then((r) => setRows(Array.isArray(r) ? r : [])).catch((e: unknown) => { if (isAalGate(e)) setDenied(true); else setNote(t('errGeneric')); });
    adminPlans().then((p) => setPlans(p.filter((x) => x.segment === 'under18' && x.active))).catch(() => setPlans([]));
  }, [t]);
  useEffect(() => { if (canSee) load(); }, [canSee, load]);

  const approve = async (row: KidsSignup) => {
    const plan = pick[row.id] ?? plans[0]?.code;
    if (!plan) { setNote(t('kdPanelNoPlan')); return; }
    setBusy(row.id); setNote('');
    try {
      const r = await kidsApprove(row.id, plan, games[row.id] ?? true);
      const who = row.name ?? row.username ?? '';
      setNote(t('kdPanelDone').replace('{name}', who).replace('{plan}', plan).replace('{date}', when(r.expires_at, lang)));
      load();
    } catch { setNote(t('errGeneric')); }
    finally { setBusy(0); }
  };

  const cancel = async (row: KidsSignup) => {
    if (!window.confirm(t('kdPanelCancelQ'))) return;
    setBusy(row.id); setNote('');
    try { await kidsCancel(row.id); setNote(t('kdPanelCancelled')); load(); }
    catch { setNote(t('errGeneric')); }
    finally { setBusy(0); }
  };

  const flip = async (row: KidsSignup, on: boolean) => {
    setBusy(row.id); setNote('');
    try { await kidsSetGames(row.user, on); load(); }
    catch { setNote(t('errGeneric')); }
    finally { setBusy(0); }
  };

  if (!canSee) return <div className="stack"><h1>{t('kdPanelTitle')}</h1><p>{t('kdPanelOnly')}</p></div>;

  return (
    <div className="stack">
      <h1>{t('kdPanelTitle')}</h1>
      <p className="muted tiny">{t('kdPanelIntro')}</p>
      {denied ? <div className="notice error" role="alert"><span>{t('kdPanelNeedAal')}</span></div> : null}
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}
      {rows && rows.length === 0 ? <p className="muted tiny">{t('kdPanelEmpty')}</p> : null}
      {(rows ?? []).map((row) => (
        <div className="card stack" key={row.id}>
          <div className="row between">
            <b>{row.name ?? row.username ?? ''}</b>
            <span className={'chip' + (row.handled ? '' : ' warn')}>{t(row.handled ? 'kdPanelHandled' : 'kdPanelOpen')}</span>
          </div>
          <span className="muted tiny">
            {row.username ? <span dir="ltr">@{row.username}</span> : null}
            {row.username ? ' · ' : null}
            {when(row.at, lang)}
            {row.locked ? ' · ' + t('kdPanelLocked') : null}
          </span>
          {row.handled ? (
            <div className="row between">
              <span className="muted tiny">{t('kdPanelGamesNow').replace('{mode}', t(row.games ? 'kdModeGames' : 'kdModeNoGames'))}</span>
              {isOwner && !row.games ? <button type="button" className="btn ghost" disabled={busy === row.id} onClick={() => void flip(row, true)}>{t('kdModeGames')}</button> : null}
              {isOwner && row.games ? <button type="button" className="btn ghost" disabled={busy === row.id} onClick={() => void flip(row, false)}>{t('kdModeNoGames')}</button> : null}
            </div>
          ) : (
            <>
              <label className="stack">
                <span>{t('kdPanelPlan')}</span>
                <select className="input" value={pick[row.id] ?? plans[0]?.code ?? ''} onChange={(e) => setPick({ ...pick, [row.id]: e.target.value })}>
                  {plans.map((p) => (
                    <option key={p.code} value={p.code}>{p.name + ' · ' + monthsLabel(p.months, t) + ' · ' + formatEgp(p.price) + ' ' + t('payEgp')}</option>
                  ))}
                </select>
              </label>
              <fieldset className="stack lockchoice">
                <legend>{t('kdPanelSystem')}</legend>
                <label className="row">
                  <input type="radio" name={'sys-' + row.id} checked={games[row.id] ?? true} onChange={() => setGames({ ...games, [row.id]: true })} />
                  <span>{t('kdPanelGames')}</span>
                </label>
                <label className="row">
                  <input type="radio" name={'sys-' + row.id} checked={(games[row.id] ?? true) === false} onChange={() => setGames({ ...games, [row.id]: false })} />
                  <span>{t('kdPanelNoGames')}</span>
                </label>
              </fieldset>
              <div className="row">
                {isOwner ? <button type="button" className="btn primary" disabled={busy === row.id || !plans.length} onClick={() => void approve(row)}>{t('kdPanelApprove')}</button> : null}
                <button type="button" className="btn ghost" disabled={busy === row.id} onClick={() => void cancel(row)}>{t('kdPanelCancel')}</button>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
