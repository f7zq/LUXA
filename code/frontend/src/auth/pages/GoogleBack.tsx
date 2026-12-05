// The way back from Google: the provider returns to this page with the session in the fragment, and the page keeps it
// and hands the member to the same place a password sign-in would. Nothing here decides who may enter; the server does.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '../../settings';
import { useAuth } from '../AuthProvider';
import * as api from '../api';
import { ErrorNotice, Shell } from '../ui';

export function GoogleBack() {
  const { t } = useSettings();
  const { onSignedIn } = useAuth();
  const nav = useNavigate();
  const [err, setErr] = useState('');

  useEffect(() => {
    const frag = new URLSearchParams(location.hash.replace(/^#/, ''));
    const q = new URLSearchParams(location.search);
    const refused = frag.get('error_description') || q.get('error_description') || frag.get('error') || q.get('error');
    const at = frag.get('access_token');
    const rt = frag.get('refresh_token');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (refused || !at || !rt) { setErr(t('googleErr')); return; }
    api.setSession({ access_token: at, refresh_token: rt, expires_at: Math.floor(Date.now() / 1000) + Number(frag.get('expires_in') ?? 3600) });
    // the tokens leave the address bar before anything else runs
    history.replaceState(null, '', location.pathname);
    void onSignedIn()
      .then((m) => { if (!m) { setErr(t('googleErr')); return; } nav(m.completed ? '/' : '/welcome', { replace: true }); })
      .catch(() => setErr(t('googleErr')));
  }, [nav, onSignedIn, t]);

  return (
    <Shell title={t('googleBack')}>
      {err ? <ErrorNotice msg={err} /> : <p className="muted">{t('googleWait')}</p>}
      {err ? <a className="btn ghost" href="/login">{t('login')}</a> : null}
    </Shell>
  );
}
