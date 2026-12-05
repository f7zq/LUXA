// Challenges (migration 038): the one live challenge, the invitation a captain sends, the archive of what finished
// and the cabinet of what the team won. The server owns the clock, the goal, the score and who may accept; this page
// only shows what came back and asks for the captain's decisions.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import * as api from './api';
import Robot3D from '../components/Robot3D';
import { AdSlot } from '../ads/AdSlot';

const refusal = (e: unknown): string => {
  const m = String((e as Error)?.message ?? '');
  if (m.includes('live challenge')) return 'chErrBusy';
  if (m.includes('not ready')) return 'chErrReady';
  return 'chErrOther';
};

/** The share of the two scores as ten marks, so a running challenge reads at a glance. */
const share = (mine: number, theirs: number): number => {
  const total = mine + theirs;
  if (total <= 0) return 0;
  return Math.round((mine / total) * 10);
};

const metricName = (m: string): string => (m === 'units' ? 'chUnits' : m === 'xp' ? 'chXp' : 'chLessons');

const when = (iso: string | null, lang: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' });
};

export function Challenges({ team, others, kids, onChanged }: { team: api.Team | null; others: api.TeamRow[]; kids: boolean; onChanged: () => void }) {
  const { t, lang } = useSettings();
  const [data, setData] = useState<api.Challenges | null>(null);
  const [arch, setArch] = useState<api.Archive | null>(null);
  const [more, setMore] = useState(20);
  const [cab, setCab] = useState<api.Cabinet | null>(null);
  const [opp, setOpp] = useState('');
  const [metric, setMetric] = useState('lessons');
  const [goal, setGoal] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);

  const teamId = team?.id ?? null;
  const load = () => setTick((n) => n + 1);
  useEffect(() => {
    api.challengesMine().then(setData).catch(() => setData(null));
    if (teamId) api.teamTrophies(teamId).then(setCab).catch(() => setCab(null));
  }, [teamId, tick]);
  // The archive is its own call: it carries the whole record and the tally, not just what finished inside the list above.
  useEffect(() => {
    if (!teamId) return;
    api.challengesArchive(more).then(setArch).catch(() => setArch(null));
  }, [teamId, tick, more]);

  if (!team) return null;
  const live = data?.live ?? null;
  const captain = team.captain;

  const act = async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(key);
    try { await fn(); load(); onChanged(); setMsg(ok ? t(ok) : ''); }
    catch (e) { setMsg(t(refusal(e))); }
    finally { setBusy(''); }
  };

  const send = () => {
    const id = Number(opp);
    if (!id) return;
    const g = goal.trim() === '' ? null : Number(goal);
    void act('send', () => api.challengeCreate(id, metric, g), 'chSent');
    setOpen(false);
  };

  const side = (c: api.Challenge, mine: boolean) => (mine ? c.a : c.b);
  const myScore = (c: api.Challenge) => (c.i_am_a ? c.score_a : c.score_b);
  const theirScore = (c: api.Challenge) => (c.i_am_a ? c.score_b : c.score_a);

  const card = (c: api.Challenge) => {
    const me = side(c, true), them = side(c, false);
    const mine = myScore(c), theirs = theirScore(c);
    const marks = share(mine, theirs);
    return (
      <div className="card stack" key={c.id}>
        <div className="row between">
          <b>{c.status === 'running' ? t('chLive') : c.status === 'invited' ? t('chInvited') : t('chTitle')}</b>
          {c.status === 'running' && c.hours_left !== null ? <span className="chip">{c.hours_left + ' ' + t('chLeft')}</span> : null}
        </div>
        <div className="row between">
          <span className="row"><span className="teamname">{me.name}</span></span>
          <b dir="ltr">{mine + ' / ' + c.goal}</b>
        </div>
        <div className="meter" role="img" aria-label={me.name + ' ' + mine + ' ' + t('chGoalOf') + ' ' + theirs}>
          {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < marks ? 'on s3' : ''} />)}
        </div>
        <div className="row between">
          <span className="row"><span className="teamname">{them.name}</span></span>
          <b dir="ltr">{theirs + ' / ' + c.goal}</b>
        </div>
        <div className="row between"><span className="muted tiny">{t('chMetric') + ': ' + t(metricName(c.metric))}</span>
          {c.status === 'invited' && !c.can_accept && !c.can_cancel ? <span className="muted tiny">{t('chWaiting')}</span> : null}</div>
        {c.can_accept || c.can_decline || c.can_cancel ? (
          <div className="row wrap">
            {c.can_accept ? <button type="button" className="btn primary sm" disabled={busy === 'accept'} onClick={() => void act('accept', () => api.challengeAccept(c.id))}>{t('chAccept')}</button> : null}
            {c.can_decline ? <button type="button" className="btn ghost sm" disabled={busy === 'decline'} onClick={() => void act('decline', () => api.challengeDecline(c.id))}>{t('chDecline')}</button> : null}
            {c.can_cancel ? <button type="button" className="btn ghost sm" disabled={busy === 'cancel'} onClick={() => void act('cancel', () => api.challengeCancel(c.id))}>{t('chCancel')}</button> : null}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="stack">
      <Robot3D size="small" mood="greet" alt={t('botName')} />
      <h2>{t('chTitle')}</h2>
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}
      {live ? card(live) : <div className="card stack"><span className="muted tiny">{t('chNone')}</span></div>}
      <AdSlot slot="board" />

      {captain && !live && !kids ? (
        <div className="card stack">
          {open ? (
            <>
              <b>{t('chInvite')}</b>
              <select className="input" aria-label={t('chOpponent')} value={opp} onChange={(e) => setOpp(e.target.value)}>
                <option value="">{t('chOpponent')}</option>
                {others.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              <select className="input" aria-label={t('chMetric')} value={metric} onChange={(e) => setMetric(e.target.value)}>
                <option value="lessons">{t('chLessons')}</option>
                <option value="units">{t('chUnits')}</option>
                <option value="xp">{t('chXp')}</option>
              </select>
              <input className="input" inputMode="numeric" value={goal} maxLength={6} placeholder={t('chGoalHint')} aria-label={t('chGoal')} onChange={(e) => setGoal(e.target.value.replace(/[^0-9]/g, ''))} />
              <div className="row wrap">
                <button type="button" className="btn primary sm" disabled={busy === 'send' || !opp} onClick={send}>{t('chSend')}</button>
                <button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>{t('chCancel')}</button>
              </div>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => setOpen(true)}>{t('chInvite')}</button>
          )}
        </div>
      ) : null}

      <div className="card stack">
        <div className="row between">
          <b>{t('chArchive')}</b>
          {arch ? (
            <span className="row wrap">
              <span className="chip">{t('chWon') + ' ' + (arch.tally.won ?? 0)}</span>
              <span className="chip">{t('chLost') + ' ' + (arch.tally.lost ?? 0)}</span>
              <span className="chip">{t('chDraw') + ' ' + (arch.tally.draw ?? 0)}</span>
            </span>
          ) : null}
        </div>
        {(arch?.items ?? []).length === 0 ? <span className="muted tiny">{t('chArchiveNone')}</span> : (
          <ul className="rows">
            {(arch?.items ?? []).map((c) => {
              const mine = myScore(c), theirs = theirScore(c);
              const chip = c.result === 'won' ? t('chWon') : c.result === 'lost' ? t('chLost')
                : c.result === 'draw' ? t('chDraw') : c.result === 'declined' ? t('chDeclined') : t('chCanceled');
              return (
                <li key={c.id}>
                  <span className="row between"><span className="teamname">{t('chAgainst') + ' ' + side(c, false).name}</span><span className="chip">{chip}</span></span>
                  <span className="row between"><b dir="ltr" className="nowrap">{mine + ' - ' + theirs}</b><span className="muted tiny nowrap">{[t(metricName(c.metric)), when(c.ends_at, lang)].filter(Boolean).join(' · ')}</span></span>
                </li>
              );
            })}
          </ul>
        )}
        {arch && arch.items.length >= more && more < 50 ? (
          <button type="button" className="btn ghost sm" onClick={() => setMore((n) => Math.min(50, n + 20))}>{t('chMore')}</button>
        ) : null}
      </div>

      <div className="card stack">
        <b>{t('chCabinet')}</b>
        {(cab?.items ?? []).length === 0 ? <span className="muted tiny">{t('chCabinetNone')}</span> : (
          <ul className="rows">
            {(cab?.items ?? []).map((w) => (
              <li key={w.id}>
                <span className="row between"><span className="teamname">{t('chAgainst') + ' ' + w.against.name}</span><span className="chip">{t(metricName(w.metric))}</span></span>
                <span className="row between"><b dir="ltr" className="nowrap">{w.score_a + ' - ' + w.score_b}</b><span className="muted tiny nowrap">{when(w.won_at, lang)}</span></span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
