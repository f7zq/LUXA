// Events (phase 9): the double-XP hour, 48-hour challenges, the monthly marathon, seasons, the live race and the
// community mission, plus the hall of fame. Every number is computed by the server from what members already did;
// this page only reads them, and asks the server for a reward it has already checked.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import * as api from './api';

/** Segments (0..10) of the event meter: no inline widths, the same meter the points page uses. */
const segs = (v: number, goal: number): number => (goal > 0 ? Math.max(0, Math.min(10, Math.floor((v / goal) * 10))) : 0);

/** What is left of an event, in hours under two days and in days above it. */
const leftOf = (ends: string): { k: 'h' | 'd' | 'e'; n: number } => {
  const ms = new Date(ends).getTime() - Date.now();
  if (!(ms > 0)) return { k: 'e', n: 0 };
  const h = Math.ceil(ms / 3600000);
  return h >= 48 ? { k: 'd', n: Math.ceil(h / 24) } : { k: 'h', n: h };
};

export function Events() {
  const { t } = useSettings();
  useTitle(t('evTitle'));
  const [items, setItems] = useState<api.Event[] | null>(null);
  const [hall, setHall] = useState<api.HallRow[]>([]);
  const [err, setErr] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(0);
  const [board, setBoard] = useState<{ id: number; rows: api.BoardRow[] } | null>(null);
  const [fr, setFr] = useState<api.Freeze | null>(null);

  const load = () => api.eventsActive().then((r) => setItems(r.items)).catch(() => setErr(true));
  useEffect(() => { void load(); }, []);
  useEffect(() => { api.hallOfFame().then((r) => setHall(r.items)).catch(() => setHall([])); }, []);
  useEffect(() => { api.freezeStatus().then(setFr).catch(() => setFr(null)); }, []);

  const claim = async (id: number) => {
    setBusy(id);
    try {
      const r = await api.eventClaim(id);
      setNote(t('evGot') + ' ' + r.xp + ' ' + t('evMetric_xp'));
      await load();
    } catch { setNote(t('errGeneric')); } finally { setBusy(0); }
  };

  const openBoard = async (id: number) => {
    if (board?.id === id) { setBoard(null); return; }
    setBusy(id);
    try { const r = await api.eventBoard(id); setBoard({ id, rows: r.items }); }
    catch { setNote(t('errGeneric')); } finally { setBusy(0); }
  };

  if (err) return <div className="empty"><p>{t('loadFailed')}</p></div>;
  if (!items) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  const leftText = (ends: string) => {
    const l = leftOf(ends);
    return l.k === 'e' ? t('evEnded') : t('evLeft') + ' ' + l.n + ' ' + t(l.k === 'd' ? 'evDays' : 'evHours');
  };

  return (
    <div className="stack">
      <h1>{t('evTitle')}</h1>
      <p className="muted tiny">{t('evIntro')}</p>
      {fr ? (
        <div className="card stack">
          <b>{t('evFreeze')}</b>
          <span className="muted tiny">{fr.this_week ? `${t('evFreezeHave')} ${fr.this_week}${fr.used ? ' · ' + t('evFreezeUsed') : ''}` : t('evFreezeNone')}</span>
        </div>
      ) : null}
      {note ? <div className="notice" role="status"><span>{note}</span></div> : null}
      {!items.length ? <div className="card"><p className="muted tiny">{t('evNone')}</p></div> : null}
      {items.map((e) => {
        const prog = e.kind === 'mission' ? e.total : e.mine;
        const canClaim = e.claimable && !e.claimed;
        return (
          <div key={e.id} className="card stack">
            <div className="row between">
              <b>{e.title}</b>
              <span className="chip">{t('evKind_' + e.kind)}</span>
            </div>
            {e.body ? <p className="muted tiny">{e.body}</p> : null}
            {e.kind === 'double_xp' ? (
              <div className="row between"><span className="muted tiny">{t('evMult')}</span><b dir="ltr">{'x' + e.multiplier}</b></div>
            ) : (
              <>
                <div className="row between">
                  <span className="muted tiny">{e.kind === 'mission' ? t('evCommunity') : t('evMine')}</span>
                  <b dir="ltr">{prog + (e.goal > 0 ? ' / ' + e.goal : ' ' + t('evMetric_' + e.metric))}</b>
                </div>
                {e.goal > 0 ? (
                  <div className="meter" role="img" aria-label={t('evMine') + ' ' + prog + ' / ' + e.goal}>
                    {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < segs(prog, e.goal) ? 'on s3' : ''} />)}
                  </div>
                ) : null}
                {e.goal > 0 ? <div className="row between"><span className="muted tiny">{t('evMetric_' + e.metric)}</span><b dir="ltr">{e.mine}</b></div> : null}
              </>
            )}
            {e.reward_xp > 0 ? <div className="row between"><span className="muted tiny">{t('evReward')}</span><b dir="ltr">{e.reward_xp}</b></div> : null}
            <div className="row between"><span className="muted tiny">{t('evTime')}</span><span>{leftText(e.ends_at)}</span></div>
            <div className="row wrap">
              {e.claimed ? <span className="chip">{t('evClaimed')}</span> : null}
              {canClaim ? <button type="button" className="btn primary" disabled={busy === e.id} onClick={() => void claim(e.id)}>{t('evClaim')}</button> : null}
              {e.kind === 'race' || e.kind === 'season' ? (
                <button type="button" className="btn ghost sm" disabled={busy === e.id} onClick={() => void openBoard(e.id)}>{board?.id === e.id ? t('evBoardHide') : t('evBoard')}</button>
              ) : null}
            </div>
            {board?.id === e.id ? (
              board.rows.length ? (
                <ol className="plain board">
                  {board.rows.map((r) => (
                    <li key={r.username} className={'row between' + (r.mine ? ' mine' : '')}>
                      <span className="nameline"><b dir="ltr">{r.rank}</b><span>{r.name}</span>{r.mine ? <span className="chip">{t('ptYou')}</span> : null}</span>
                      <span className="muted tiny" dir="ltr">{r.value}</span>
                    </li>
                  ))}
                </ol>
              ) : <p className="muted tiny">{t('evNoBoard')}</p>
            ) : null}
          </div>
        );
      })}
      <div className="card stack">
        <b>{t('evHall')}</b>
        {hall.length ? (
          <ol className="plain stack">
            {hall.map((h) => (
              <li key={h.id} className="row between">
                <span className="nameline"><b dir="ltr">{h.place}</b><span>{h.name}</span><span className="muted tiny">{h.label}</span></span>
                <span className="muted tiny" dir="ltr">{h.value}</span>
              </li>
            ))}
          </ol>
        ) : <p className="muted tiny">{t('evHallNone')}</p>}
      </div>
      <div className="panelend" />
    </div>
  );
}
