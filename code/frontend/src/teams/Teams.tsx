// Teams page (phase 11): your team, the teams near your level, and the teams board.
// Every rule (size, captain rank, level, who may join, what a kids-mode member sees) is the server's; this page
// renders what came back and shows the refusal in words when the server says no.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import * as api from './api';
import { Challenges } from './Challenges';

/** The eight logo shapes the server offers; the shape carries the team, the ring carries the theme. */
const LOGO_PATHS: Record<string, string> = {
    shield: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3z',
    lion: 'M12 13a4 4 0 100-8 4 4 0 000 8zM7 9c-1-2 0-4 2-4M17 9c1-2 0-4-2-4M9 20l1-4M15 20l-1-4',
    falcon: 'M4 16l4-8 4 4 4-6 4 10z',
    crown: 'M4 17l3-9 5 5 5-5 3 9H4zM4 19h16',
    star: 'M12 4l2.6 5.4 6 .8-4.4 4.2 1.1 5.9L12 17.5 6.7 20.3l1.1-5.9L3.4 10.2l6-.8L12 4z',
    flame: 'M12 20c4-3 6-6 6-9a6 6 0 10-12 0c0 3 2 6 6 9z',
    wave: 'M3 14c3-4 6-4 9 0s6 4 9 0M3 9c3-4 6-4 9 0s6 4 9 0',
    leaf: 'M12 4c5 4 6 8 4 12-2 3-6 3-8 0-2-4-1-8 4-12zM12 8v9',
};

/** One logo slot; the same drawing in the gallery, the roster card and the board. */
function TeamMark({ logo, big }: { logo: string; big?: boolean }) {
  return (
    <span className={big ? 'tmark lg' : 'tmark'} aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d={LOGO_PATHS[logo] ?? LOGO_PATHS.shield} /></svg>
    </span>
  );
}

/** The server's refusals, in words the member reads. */
const refusal = (e: unknown): string => {
  const m = String((e as Error)?.message ?? '');
  if (m.includes('name_taken')) return 'tmErrTaken';
  if (m.includes('bad name')) return 'tmErrName';
  if (m.includes('bad code')) return 'tmErrCode';
  if (m.includes('full')) return 'tmErrFull';
  if (m.includes('in_team')) return 'tmErrIn';
  if (m.includes('kids team')) return 'tmErrKids';
  return 'tmErrOther';
};

export function Teams() {
  const { t } = useSettings();
  useTitle(t('teamsTitle'));
  const [list, setList] = useState<api.TeamsList | null>(null);
  const [board, setBoard] = useState<api.Board | null>(null);
  const [name, setName] = useState('');
  const [logo, setLogo] = useState('shield');
  const [priv, setPriv] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);

  const load = () => Promise.all([api.teamsList(), api.teamsBoard()])
    .then(([l, b]) => { setList(l); setBoard(b); })
    .catch(() => setErr(true));
  useEffect(() => { void load(); }, []);

  const run = async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(key);
    try { await fn(); await load(); setMsg(ok ? t(ok) : ''); }
    catch (e) { setMsg(t(refusal(e))); }
    finally { setBusy(''); }
  };

  if (err) return <div className="empty"><p>{t('loadFailed')}</p></div>;
  if (!list) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  const mine = list.mine;
  const kids = list.kids || !!mine?.kids;
  const create = () => {
    const v = name.trim();
    if (v.length < api.NAME_MIN || v.length > api.NAME_MAX) { setMsg(t('tmErrName')); return; }
    void run('create', () => api.teamCreate(v, logo, priv), 'tmSaved');
  };

  return (
    <div className="stack">
      <h1>{t('teamsTitle')}</h1>
      <p className="small-note">{kids ? t('tmKidsRule') : t('tmRule')}</p>
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}

      {mine ? (
        <div className="card stack">
          <div className="row">
            <TeamMark logo={mine.logo} big />
            <span className="grow tmeta">
              <b className="teamname">{mine.name}</b>
              <span className="muted tiny">{t('tmLevel') + ' '}<span dir="ltr">{mine.level}</span>{' · '}<span dir="ltr">{mine.members + ' / ' + mine.cap}</span>{' ' + t('tmMembers')}</span>
            </span>
            <span className={mine.ready ? 'chip ok' : 'chip'}>{mine.ready ? t('tmReady') : t('tmNeeds')}</span>
          </div>
          <ul className="rost">
            {mine.roster.map((r) => (
              <li key={r.username}>
                <span className="av" aria-hidden="true">{r.username.slice(0, 1)}</span>
                <span className="grow">{r.name || r.username}</span>
                {r.role === 'captain' ? <span className="chip">{t('tmCaptain')}</span> : <span className="tiny">{t('tmMember')}</span>}
                {mine.captain && r.role !== 'captain' ? (
                  <button type="button" className="btn ghost sm" disabled={busy === 'kick'} onClick={() => void run('kick', () => api.teamKick(r.id), 'tmSaved')}>{t('tmKick')}</button>
                ) : null}
              </li>
            ))}
          </ul>
          {mine.code ? (
            <div className="code">
              <span className="tiny">{t('tmCode')}</span>
              <b dir="ltr">{mine.code}</b>
              <button type="button" className="btn ghost sm" disabled={busy === 'code'} onClick={() => void run('code', () => api.teamRotateCode(), 'tmSaved')}>{t('tmRotate')}</button>
            </div>
          ) : null}
          {mine.captain ? (
            <div className="stack">
              <input className="input" value={name} maxLength={api.NAME_MAX} placeholder={t('tmRename')} aria-label={t('tmRename')} onChange={(e) => setName(e.target.value)} />
              <div className="gal">
                {list.logos.map((l) => (
                  <button key={l} type="button" className={l === logo ? 'tmark on' : 'tmark'} aria-pressed={l === logo} aria-label={l} onClick={() => setLogo(l)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={LOGO_PATHS[l] ?? LOGO_PATHS.shield} /></svg>
                  </button>
                ))}
              </div>
              <div className="row wrap">
                <button type="button" className="btn primary sm" disabled={busy === 'save'} onClick={() => void run('save', () => api.teamUpdate(name.trim() || null, logo, null), 'tmSaved')}>{t('tmSave')}</button>
                <span className="row">
                  <span className="muted tiny">{t('tmPrivate')}</span>
                  <button type="button" className="switch" role="switch" aria-checked={mine.private} aria-label={t('tmPrivate')} disabled={busy === 'priv'} onClick={() => void run('priv', () => api.teamUpdate(null, null, !mine.private), 'tmSaved')} />
                </span>
              </div>
            </div>
          ) : null}
          <button type="button" className="btn danger sm" disabled={busy === 'leave'} onClick={() => void run('leave', () => api.teamLeave(), 'tmLeft')}>{t('tmLeave')}</button>
        </div>
      ) : (
        <>
          <div className="card stack">
            <b>{t('tmCreate')}</b>
            <input className="input" value={name} maxLength={api.NAME_MAX} placeholder={t('tmName')} aria-label={t('tmName')} onChange={(e) => setName(e.target.value)} />
            <span className="muted tiny">{t('tmNameHint')}</span>
            <span className="muted tiny">{t('tmLogo')}</span>
            <div className="gal">
              {list.logos.map((l) => (
                <button key={l} type="button" className={l === logo ? 'tmark on' : 'tmark'} aria-pressed={l === logo} aria-label={l} onClick={() => setLogo(l)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={LOGO_PATHS[l] ?? LOGO_PATHS.shield} /></svg>
                </button>
              ))}
            </div>
            <div className="row between">
              <span className="muted tiny">{t('tmPrivate')}</span>
              <button type="button" className="switch" role="switch" aria-checked={priv} aria-label={t('tmPrivate')} onClick={() => setPriv(!priv)} />
            </div>
            <button type="button" className="btn primary" disabled={busy === 'create'} onClick={create}>{t('tmCreateBtn')}</button>
          </div>

          <div className="card stack">
            <b>{t('tmJoinCode')}</b>
            <div className="row">
              <input className="input" value={code} maxLength={8} placeholder={t('tmCode')} aria-label={t('tmCode')} onChange={(e) => setCode(e.target.value.toUpperCase())} />
              <button type="button" className="btn" disabled={busy === 'joincode' || !code.trim()} onClick={() => void run('joincode', () => api.teamJoinCode(code.trim()), 'tmSaved')}>{t('tmJoin')}</button>
            </div>
          </div>

          <div className="card stack">
            <b>{t('tmNear')}</b>
            {list.items.length === 0 ? <p className="muted tiny">{t('tmNone')}</p> : (
              <ul className="plain stack">
                {list.items.map((row) => (
                  <li key={row.id} className="team">
                    <TeamMark logo={row.logo} />
                    <span className="grow tmeta">
                      <b className="teamname">{row.name}</b>
                      <span className="muted tiny"><span dir="ltr">{row.members + ' / ' + row.cap}</span>{' ' + t('tmMembers')}{' · ' + t('tmLevel') + ' '}<span dir="ltr">{row.level}</span></span>
                    </span>
                    <span className={row.ready ? 'chip ok' : 'chip'}>{row.ready ? t('tmReady') : t('tmNeeds')}</span>
                    <button type="button" className="btn sm" disabled={busy === 'join' || row.members >= row.cap} onClick={() => void run('join', () => api.teamJoin(row.id), 'tmSaved')}>
                      {row.members >= row.cap ? t('tmFull') : t('tmJoin')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <Challenges team={mine} others={list.items} kids={kids} onChanged={() => void load()} />

      {kids ? null : <div className="card stack">
        <div className="row between"><b>{t('tmBoard')}</b><span className="muted tiny">{t('tmWeek') + ' · ' + t('tmAll')}</span></div>
        <ol className="board plain">
          {(board?.items ?? []).map((row) => (
            <li key={row.id} className={row.mine ? 'mine' : ''}>
              <span className="row between">
                <span className="row"><TeamMark logo={row.logo} /><span>{row.name}</span></span>
                <span className="row"><b dir="ltr">{row.week_xp}</b><span className="tiny" dir="ltr">{row.all_xp}</span>{row.trophies ? <span className="chip">{row.trophies + ' ' + t('tmTrophies')}</span> : null}</span>
              </span>
            </li>
          ))}
        </ol>
        {(board?.items ?? []).length === 0 ? <p className="muted tiny">{t('tmNone')}</p> : null}
      </div>}
    </div>
  );
}
