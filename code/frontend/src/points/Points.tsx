// My points: level, XP, streak, badges, the daily treasure and the leaderboard. All numbers come from the server.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import * as api from './api';
import { BadgeIcon } from './Badge';
import { AdSlot } from '../ads/AdSlot';

export function Points() {
  const { t } = useSettings();
  useTitle(t('pointsTitle'));
  const [me, setMe] = useState<api.Me | null>(null);
  const [period, setPeriod] = useState<api.Period>('week');
  const [board, setBoard] = useState<api.Row[] | null>(null);
  const [got, setGot] = useState<number | null>(null);
  const [err, setErr] = useState(false);
  const [note, setNote] = useState('');
  const [inv, setInv] = useState<api.Invite | null>(null);
  const [medals, setMedals] = useState<api.Medals | null>(null);
  const [copied, setCopied] = useState(false);
  const share = async (kind: 'badge' | 'level', code: string | null) => {
    try { await api.shareAchievement(kind, code); setNote(t('ptShared')); }
    catch (e) { const m = String((e as Error)?.message ?? ''); setNote(m.includes('already') ? t('ptAlreadyShared') : t('errGeneric')); }
  };
  const load = () => api.pointsMe().then(setMe).catch(() => setErr(true));
  useEffect(() => { void load(); }, []);
  useEffect(() => { api.myInvite().then(setInv).catch(() => setInv(null)); }, []);
  useEffect(() => { api.medalsMe().then(setMedals).catch(() => setMedals(null)); }, []);
  useEffect(() => { let on = true; api.leaderboard(period).then((r) => { if (on) setBoard(r.items); }).catch(() => { if (on) setBoard([]); }); return () => { on = false; }; }, [period]);
  if (err) return <div className="empty"><p>{t('loadFailed')}</p></div>;
  if (!me) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;
  const seg = api.levelSegments(me);
  return (
    <div className="stack">
      <h1>{t('pointsTitle')}</h1>
      {me.boost ? <div className="notice" role="status"><span>{t('ptBoost')}</span></div> : null}
      <div className={'card stack levelcard lvl-' + api.levelTier(me.level)}>
        <div className="row between"><b>{t('lvCardTitle')}</b><span className="chip">{t('lvTier_' + api.levelTier(me.level))}</span></div>
        <div className="row between"><span className="muted tiny">{t('ptLevel')}</span><b dir="ltr">{me.level}</b></div>
        <div className="meter" role="img" aria-label={t('ptLevel') + ' ' + me.level}>{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < seg ? 'on s3' : ''} />)}</div>
        <div className="row between"><span className="muted tiny">{t('ptXp')}</span><b dir="ltr">{me.xp + ' / ' + me.level_to}</b></div>
        <div className="row between"><span className="muted tiny">{t('ptToday')}</span><b dir="ltr">{me.today + ' / ' + me.cap}</b></div>
        <div className="row between"><span className="muted tiny">{t('ptWeek')}</span><b dir="ltr">{me.week}</b></div>
        <div className="row between"><span className="muted tiny">{t('ptStreak')}</span><b dir="ltr">{me.streak}</b></div>
        <button type="button" className="btn ghost sm" onClick={() => void share('level', null)}>{t('ptShareLevel')}</button>
      </div>
      <div className="card stack">
        <b>{t('ptTreasure')}</b>
        {got !== null ? <p>{t('ptGot') + ' '}<b dir="ltr">{got}</b>{' ' + t('ptXp')}</p> : null}
        {me.treasure_open && got === null ? <button type="button" className="btn primary" onClick={() => api.treasure().then((r) => { setGot(r.xp); void load(); }).catch(() => setErr(true))}>{t('ptClaim')}</button>
          : got === null ? <p className="muted tiny">{t('ptClaimed')}</p> : null}
      </div>
      <div className="card stack">
        <b>{t('ptBadges')}</b>
        {me.badges.length ? (
          <ul className="badgegrid">
            {me.badges.map((b) => (
              <li key={b} className="badgeitem">
                <BadgeIcon code={b} />
                <span className="chip">{t('bd_' + b)}</span>
                <button type="button" className="btn ghost sm" onClick={() => void share('badge', b)}>{t('ptShare')}</button>
              </li>
            ))}
          </ul>
        ) : <p className="muted tiny">{t('ptNoBadges')}</p>}
        {note ? <p className="muted tiny" role="status">{note}</p> : null}
      </div>
      {medals ? (
        <div className="card stack">
          <b>{t('mdTitle')}</b>
          <div className="row wrap">
            <span className="chip">{t('mdGold') + ': ' + medals.gold}</span>
            <span className="chip">{t('mdSilver') + ': ' + medals.silver}</span>
            <span className="chip">{t('mdBronze') + ': ' + medals.bronze}</span>
          </div>
          {medals.items.length ? (
            <ol className="plain stack">
              {medals.items.slice(0, 4).map((m) => (
                <li key={m.week} className="row between">
                  <span className="muted tiny">{t('mdPlace_' + m.place)}</span>
                  <span className="muted tiny" dir="ltr">{m.week}</span>
                </li>
              ))}
            </ol>
          ) : <p className="muted tiny">{t('mdNone')}</p>}
        </div>
      ) : null}
      {inv ? (
        <div className="card stack">
          <b>{t('ptInvite')}</b>
          <p className="muted tiny">{t('ptInviteBody')}</p>
          <div className="row between"><span className="muted tiny">{t('ptInviteCode')}</span><b dir="ltr">{inv.code}</b></div>
          <div className="row between"><span className="muted tiny">{t('ptInviteXp')}</span><b dir="ltr">{inv.xp}</b></div>
          <div className="row wrap">
            <button type="button" className="btn sm" onClick={() => { void navigator.clipboard?.writeText(location.origin + inv.path).then(() => setCopied(true)).catch(() => setCopied(false)); }}>{copied ? t('ptInviteCopied') : t('ptInviteCopy')}</button>
            <Link className="btn ghost sm" to={inv.path}>{t('ptInviteOpen')}</Link>
          </div>
          <p className="muted tiny">{t('ptInviteInvited')}: <b dir="ltr">{inv.invited}</b> · {t('ptInviteRewarded')}: <b dir="ltr">{inv.rewarded}</b></p>
        </div>
      ) : null}
      <div className="row">
        {api.PERIODS.map((p) => <button key={p} type="button" aria-pressed={period === p} className={'btn sm' + (period === p ? ' primary' : '')} onClick={() => { setBoard(null); setPeriod(p); }}>{t(p === 'week' ? 'ptWeekTab' : p === 'month' ? 'ptMonthTab' : 'ptAllTab')}</button>)}
      </div>
      <AdSlot slot="board" />
      <div className="card stack">
        <b>{t('ptBoard')}</b>
        {board === null ? <div className="skeleton" /> : !board.length ? <p className="muted tiny">{t('ptNoBoard')}</p> : (
          <ol className="plain board">
            {board.map((r) => (
              <li key={r.username} className={'row between' + (r.mine ? ' mine' : '')}>
                <span className="nameline"><b dir="ltr">{r.rank}</b><Link to={'/u/' + r.username}>{r.name}</Link>{r.mine ? <span className="chip">{t('ptYou')}</span> : null}</span>
                <span className="muted tiny" dir="ltr">{r.xp}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="card stack points-discover">
        <b>{t('evHome')}</b>
        <Link className="row between" to="/events"><span>{t('evOpen')}</span><span aria-hidden="true">↗</span></Link>
        <Link className="row between" to="/teams"><span>{t('tmOpen')}</span><span aria-hidden="true">↗</span></Link>
      </div>
      <div className="panelend" />
    </div>
  );
}
