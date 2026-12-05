import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../../settings';
import { useAuth } from '../AuthProvider';
import * as api from '../api';
import { ErrorNotice, Shell } from '../ui';
import { InstallHint } from '../../components/InstallHint';

const STAFF = ['owner', 'admin', 'moderator'];
export function Account() {
  const { t } = useSettings();
  const { me, logout } = useAuth();
  const nav = useNavigate();
  const [mfaOn, setMfaOn] = useState<boolean | null>(null);
  useEffect(() => { api.getUser().then((u) => setMfaOn(!!api.verifiedTotp(u))).catch(() => setMfaOn(null)); }, []);
  const staff = !!me?.roles.some((r) => STAFF.includes(r));
  const signOut = () => logout().then(() => nav('/login', { replace: true }));
  return (
    <Shell title={t('accountTitle')}>
      <div className="card">
        <span className="row">
          <span className={'me-avatar frame-' + (me?.premium ? 'gold' : 'none')}><span className={'av ' + (me?.avatar_key ?? 'a1')} /></span>
          <span>
            <h3 className={me?.premium ? 'nm-premium' : undefined}>{me?.display_name ?? me?.username}</h3>
            <p dir="ltr" className="muted">@{me?.username}</p>
          </span>
        </span>
        <div className="row wrap account-membership">
          <span className={'chip ' + (me?.premium ? 'account-premium' : 'account-free')}>{me?.premium ? t('profileTierPremium') : t('profileTierFree')}</span>
          {me?.kids_mode && <span className="chip">{t('kidsOn')}</span>}
          {me?.username && <Link className="text-link" to={'/u/' + me.username}>{t('profileTitle')}</Link>}
        </div>
      </div>
      {staff && mfaOn === false && !me?.preview && <ErrorNotice msg={t('mustMfa')} />}
      {staff ? <Link className="btn primary account-admin-link" to="/admin">{t('admTitle')}</Link> : null}
      <section className="card stack account-section">
        <b>{t('lookTitle')}</b>
        <Link className="account-setting-link" to="/account/style"><span>{t('lookTitle')}</span><span aria-hidden="true">↗</span></Link>
        <Link className="account-setting-link" to="/account/sessions"><span>{t('sessionsTitle')}</span><span aria-hidden="true">↗</span></Link>
      </section>
      <section className="card stack account-section">
        <b>{t('secTitle')}</b>
        <Link className="account-setting-link" to="/account/security"><span>{t('secTitle')}</span><span aria-hidden="true">↗</span></Link>
        <Link className="account-setting-link" to="/account/data"><span>{t('dataTitle')}</span><span aria-hidden="true">↗</span></Link>
      </section>
      <button type="button" className="btn ghost account-signout" onClick={() => void signOut()}>{t('signOut')}</button>
      <InstallHint />
    </Shell>
  );
}
