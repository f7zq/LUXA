import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useSettings } from '../../settings';
import { useAuth } from '../AuthProvider';
import * as api from '../api';
import { ErrorNotice, Shell } from '../ui';

const TYPES = ['signup', 'recovery', 'email_change', 'magiclink', 'invite'];
const HASH_RE = /^[A-Za-z0-9_-]{8,128}$/;
/** The page an emailed link opens: checks the one-time token through the proxy, then routes by link type. */
export function Confirm() {
  const { t } = useSettings();
  const [q] = useSearchParams();
  const { onSignedIn } = useAuth();
  const nav = useNavigate();
  const [bad, setBad] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const hash = q.get('token_hash') ?? '';
    const type = q.get('type') ?? '';
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!HASH_RE.test(hash) || !TYPES.includes(type)) { setBad(true); return; }
    history.replaceState(null, '', '/auth/confirm'); // keep the one-time token out of the address bar and history
    api.confirmToken(hash, type).then(async () => {
      const m = await onSignedIn();
      nav(type === 'recovery' ? '/reset/new' : m?.completed ? '/' : '/welcome', { replace: true });
    }).catch(() => setBad(true));
  }, [q, nav, onSignedIn]);
  return (
    <Shell title={t(bad ? 'expired' : 'confirmingEmail')}>
      {bad ? <><ErrorNotice msg={t('linkBad')} /><Link to="/login">{t('goLogin')}</Link></> : <p className="muted" role="status">{t('loading')}</p>}
    </Shell>
  );
}
