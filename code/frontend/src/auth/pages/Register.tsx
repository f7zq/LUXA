import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../../settings';
import { useAuth } from '../AuthProvider';
import * as api from '../api';
import { EmailField, ErrorNotice, FormError, PasswordField, Shell, requireNewPassword, useAction } from '../ui';
import { EMAIL_RE } from '../validate';

export function Register() {
  const { t } = useSettings();
  const { onSignedIn } = useAuth();
  const nav = useNavigate();
  const { busy, err, run } = useAction();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const toVerify = () => nav('/verify', { replace: true, state: { email: email.trim() } });
  const submit = () => run(async () => {
    if (!EMAIL_RE.test(email)) throw new FormError(t('errEmail'));
    requireNewPassword(pw, t('errPass'));
    try {
      const r = await api.signUp(email.trim(), pw);
      if (r.needsConfirm) toVerify(); else { await onSignedIn(); nav('/welcome', { replace: true }); }
    } catch (e) {
      if (e instanceof api.ApiError && e.code === 'user_already_exists') toVerify(); else throw e;
    }
  });
  return (
    <Shell title={t('register')} onSubmit={() => void submit()}>
      <EmailField id="em" label={t('email')} value={email} onChange={setEmail} />
      <PasswordField id="pw" label={t('password')} value={pw} onChange={setPw} isNew />
      <ErrorNotice msg={err} />
      <button type="submit" className="btn primary" disabled={busy}>{t('register')}</button>
      <a className="btn ghost" href={api.googleStart(api.googleBackUrl())}>{t('googleBtn')}</a>
      <p className="muted">{t('haveAccount')} <Link to="/login">{t('login')}</Link></p>
    </Shell>
  );
}
