import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useSettings } from '../../settings';
import { useToast } from '../../components/Toast';
import { useAuth } from '../AuthProvider';
import * as api from '../api';
import { ErrorNotice, PasswordField, Shell, requireNewPassword, useAction } from '../ui';

export function NewPassword() {
  const { t } = useSettings();
  const { status } = useAuth();
  const nav = useNavigate();
  const { toast } = useToast();
  const { busy, err, run } = useAction();
  const [pw, setPw] = useState('');
  if (status === 'out') return <Navigate to="/login" replace />;
  const submit = () => run(async () => {
    requireNewPassword(pw, t('errPass'));
    await api.setNewPassword(pw);
    toast(t('saved'));
    nav('/', { replace: true });
  });
  return (
    <Shell title={t('resetTitle')} onSubmit={() => void submit()}>
      <PasswordField id="np" label={t('newPassword')} value={pw} onChange={setPw} isNew />
      <ErrorNotice msg={err} />
      <button type="submit" className="btn primary" disabled={busy}>{t('changePassword')}</button>
    </Shell>
  );
}
