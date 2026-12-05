import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../../settings';
import { useAuth } from '../AuthProvider';
import * as api from '../api';
import { EmailField, ErrorNotice, Field, FormError, PasswordField, Shell, useAction } from '../ui';
import { EMAIL_RE } from '../validate';

export function Login() {
  const { t } = useSettings();
  const { onSignedIn, status } = useAuth();
  const nav = useNavigate();
  const { busy, err, run } = useAction();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [factor, setFactor] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState(false);
  const done = async () => { const m = await onSignedIn(); if (!m) throw new api.ApiError(403, 'device_blocked', 'blocked'); nav(m && !m.completed ? '/welcome' : '/', { replace: true }); };
  useEffect(() => { if (status === 'in' && !factor) nav('/', { replace: true }); }, [status, factor, nav]);
  const signIn = () => run(async () => {
    if (!EMAIL_RE.test(email)) throw new FormError(t('errEmail'));
    if (pw === '') throw new FormError(t('errPass'));
    const u = await api.signIn(email.trim(), pw);
    const f = api.verifiedTotp(u);
    if (f) setFactor(f.id); else await done();
  });
  const sendCode = () => run(async () => {
    if (recovery) await api.mfaRecover(code.trim()); else await api.mfaVerify(factor!, code.trim());
    await done();
  });
  if (factor) {
    return (
      <Shell title={t('mfaTitle')} onSubmit={() => void sendCode()}>
        <p className="muted">{t('mfaBody')}</p>
        <Field id="c6" label={recovery ? t('recoveryCode') : t('code6')} ltr auto="one-time-code" mode={recovery ? 'text' : 'numeric'} max={recovery ? 12 : 6} value={code} onChange={setCode} invalid={err !== ''} />
        <ErrorNotice msg={err} />
        <button type="submit" className="btn primary" disabled={busy}>{t('verify')}</button>
        <button type="button" className="btn ghost" onClick={() => { setRecovery(!recovery); setCode(''); }}>{recovery ? t('backToCode') : t('useRecovery')}</button>
      </Shell>
    );
  }
  return (
    <Shell title={t('login')} onSubmit={() => void signIn()}>
      <EmailField id="em" label={t('email')} value={email} onChange={setEmail} />
      <PasswordField id="pw" label={t('password')} value={pw} onChange={setPw} />
      <ErrorNotice msg={err} />
      <button type="submit" className="btn primary" disabled={busy}>{t('login')}</button>
      <a className="btn ghost" href={api.googleStart(api.googleBackUrl())}>{t('googleBtn')}</a>
      <Link to="/reset">{t('forgot')}</Link>
      <p className="muted">{t('noAccount')} <Link to="/register">{t('register')}</Link></p>
    </Shell>
  );
}
