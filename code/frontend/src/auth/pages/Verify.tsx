import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSettings } from '../../settings';
import * as api from '../api';
import { ErrorNotice, Notice, Shell, useAction } from '../ui';

const RESEND_SECONDS = 60;
export function Verify() {
  const { t } = useSettings();
  const email = (useLocation().state as { email?: string } | null)?.email ?? '';
  const { busy, err, run } = useAction();
  const [wait, setWait] = useState(RESEND_SECONDS);
  const [sent, setSent] = useState(false);
  useEffect(() => { if (wait <= 0) return; const id = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(id); }, [wait]);
  const again = () => run(async () => { await api.resendConfirm(email); setSent(true); setWait(RESEND_SECONDS); });
  return (
    <Shell title={t('verifyTitle')} onSubmit={() => void again()}>
      <Notice kind="ok">{t('verifyBody')}</Notice>
      {sent && <Notice kind="ok">{t('sentAgain')}</Notice>}
      <ErrorNotice msg={err} />
      <button type="submit" className="btn" disabled={busy || wait > 0 || !email}>{t('resend')}{wait > 0 ? ` (${t('resendIn')} ${wait} ${t('seconds')})` : ''}</button>
      <Link to="/login">{t('goLogin')}</Link>
    </Shell>
  );
}
