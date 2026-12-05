// Online now (phase 7 «ناس مباشر»): the members here at this moment, with a follow and a challenge. The server decides
// who is listed and every flag on the row; the page only shows what it sends. A challenge opens the member's profile,
// where the duel rules live (129) — it needs a mutual follow, so it is offered only when the server says so.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { followSet } from '../feed/api';
import { AdSlot } from '../ads/AdSlot';
import * as api from './api';

export function Online() {
  const { t } = useSettings();
  useTitle(t('onTitle'));
  const [rows, setRows] = useState<api.OnlineRow[] | null>(null);
  const [count, setCount] = useState(0);
  const [msg, setMsg] = useState('');
  const load = useCallback(() => api.onlineNow().then((r) => { setRows(r.items); setCount(r.count); setMsg(''); }).catch(() => { setRows([]); setMsg(t('onKids')); }), [t]);
  useEffect(() => { void load(); const id = window.setInterval(() => { if (!document.hidden) void load(); }, 60000); return () => window.clearInterval(id); }, [load]);
  const flip = (r: api.OnlineRow) => followSet(r.person.username, !r.following).then(load).catch(() => setMsg(t('errGeneric')));
  return (
    <div className="stack">
      <div className="row between wrap">
        <div className="stack">
          <h1>{t('onTitle')}</h1>
          <span className="muted tiny">{t('onIntro')}</span>
        </div>
        <span className="chip">{count + ' ' + t('onCount')}</span>
      </div>
      {msg ? <div className="notice" role="status"><span>{msg}</span></div> : null}
      <b>{t('onList')}</b>
      {rows === null ? <div className="skeleton" /> : null}
      {rows && !rows.length && !msg ? <p className="card muted">{t('onNone')}</p> : null}
      {rows?.map((r) => (
        <div key={r.person.username} className="card stack">
          <div className="row between wrap">
            <Link className="postauthor" to={'/u/' + r.person.username}>
              <span className="avframe">{r.person.avatar ? <span className={'av ' + r.person.avatar} /> : <span className="avin">{r.person.name.slice(0, 1)}</span>}</span>
              <span className="stack">
                <span className="row"><b>{r.person.name}</b><span className="chip" dir="ltr">{r.level}</span></span>
                <span className="muted tiny">{r.status_line ? r.status_line : t('onNoStatus')}</span>
              </span>
            </Link>
            <div className="row wrap">
              {r.duel_open ? <span className="chip">{t('onOpenDuel')}</span>
                : r.mutual ? <Link className="btn sm primary" to={'/u/' + r.person.username}>{t('onChallenge')}</Link> : null}
              <button type="button" aria-pressed={r.following} className="btn sm ghost" onClick={() => void flip(r)}>{r.following ? t('onUnfollow') : t('onFollow')}</button>
            </div>
          </div>
        </div>
      ))}
      <p className="muted tiny">{t('onTip')}</p>
      <AdSlot slot="pages" />
      <div className="panelend" />
    </div>
  );
}
